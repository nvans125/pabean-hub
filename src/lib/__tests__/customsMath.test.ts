import { describe, expect, it } from 'vitest';
import { calculateCustomsDuty, roundUpThousand } from '../customsMath';

describe('customsMath', () => {
  it('rounds positive amounts up to nearest Rp 1.000 per DJBC billing convention', () => {
    expect(roundUpThousand(0)).toBe(0);
    expect(roundUpThousand(-500)).toBe(0);
    expect(roundUpThousand(1000)).toBe(1000);
    expect(roundUpThousand(1001)).toBe(2000);
    expect(roundUpThousand(15850000.1)).toBe(15851000);
  });

  it('computes FOB with auto 0.5% insurance, MFN vs FTA savings, and DPP Nilai Lain (effective 11%)', () => {
    const result = calculateCustomsDuty({
      incoterm: 'FOB',
      ndpbm: 15000,
      inlandOrigin: 0,
      freight: 2000,
      insurance: 0,
      autoInsurance: true,
      ppnMode: 'DPP_NILAI_LAIN',
      pph22Mode: 'API_2_5',
      useFta: true,
      items: [
        {
          id: '1',
          hsCode: '8504.40.90',
          description: 'Inverter',
          goodsValue: 18000,
          bmMfnRate: 10,
          bmFtaRate: 0,
          bmtRate: 0,
          cukaiIdr: 0,
          ppnbmRate: 0,
        },
      ],
      localCharges: [{ id: 'lc1', label: 'Biaya THC & Lokal', amountIdr: 5000000 }],
      totalUnits: 100,
    });

    // C+F = 20000, auto insurance 0.5% = 100, CIF = 20100 USD
    expect(result.effectiveInsurance).toBeCloseTo(100, 5);
    expect(result.cifForeign).toBeCloseTo(20100, 5);
    expect(result.cifIdr).toBe(301500000);

    // MFN BM 10% = 30.150.000
    expect(result.mfnTotals.bmIdr).toBe(30150000);
    // FTA BM 0% = 0
    expect(result.ftaTotals.bmIdr).toBe(0);
    // Active is FTA
    expect(result.activeTotals.nilaiImporIdr).toBe(301500000);
    // DPP Nilai Lain: 12% * (11/12) * 301.500.000 = 33.165.000
    expect(result.activeTotals.ppnIdr).toBe(33165000);
    // PPh 22 API 2.5% * 301.500.000 = 7.537.500 -> rounded up 7.538.000
    expect(result.activeTotals.pph22Idr).toBe(7538000);
    expect(result.savingsIdr).toBeGreaterThan(30000000);
    expect(result.totalLandedCostIdr).toBe(
      result.cifIdr + result.activeTotals.totalBillingIdr + 5000000
    );
    expect(result.unitLandedCostIdr).toBe(Math.round(result.totalLandedCostIdr / 100));
  });

  it('prorates freight and insurance proportionally across multiple HS lines', () => {
    const result = calculateCustomsDuty({
      incoterm: 'EXW',
      ndpbm: 16000,
      inlandOrigin: 500,
      freight: 1500,
      insurance: 200,
      autoInsurance: false,
      ppnMode: 'PPN_11',
      pph22Mode: 'NON_API_7_5',
      useFta: false,
      items: [
        {
          id: 'a',
          hsCode: '8422.40.00',
          description: 'Item A',
          goodsValue: 3000,
          bmMfnRate: 5,
          bmFtaRate: 0,
          bmtRate: 0,
          cukaiIdr: 0,
          ppnbmRate: 0,
        },
        {
          id: 'b',
          hsCode: '7208.39.90',
          description: 'Item B',
          goodsValue: 1000,
          bmMfnRate: 15,
          bmFtaRate: 5,
          bmtRate: 10,
          cukaiIdr: 0,
          ppnbmRate: 0,
        },
      ],
      localCharges: [],
      totalUnits: 1,
    });

    // Item A gets 75% of 2200 = 1650; Item B gets 25% of 2200 = 550
    expect(result.lines[0].cifForeign).toBeCloseTo(4650, 5);
    expect(result.lines[1].cifForeign).toBeCloseTo(1550, 5);
    expect(result.mfnTotals.bmtIdr).toBe(roundUpThousand(1550 * 16000 * 0.1));
  });
});

import { describe, expect, it } from 'vitest';
import { calculateCbm } from '../cbmMath';

describe('cbmMath', () => {
  it('calculates carton CBM, air volumetric weight, sea W/M, and container recommendation', () => {
    const res = calculateCbm([
      {
        id: '1',
        label: 'Test Carton',
        lengthCm: 50,
        widthCm: 40,
        heightCm: 50,
        qty: 200,
        weightPerCartonKg: 10,
      },
    ]);

    // 50*40*50 = 100,000 cm3 = 0.1 CBM per carton * 200 = 20 CBM
    expect(res.totalCbm).toBeCloseTo(20, 4);
    expect(res.totalWeightKg).toBe(2000);
    // Air volumetric: 20 * 1,000,000 / 6000 = 3333.33 kg
    expect(res.airVolumetricKg).toBeCloseTo(3333.333, 2);
    expect(res.airChargeableKg).toBeCloseTo(3333.333, 2);
    expect(res.seaLclChargeableWm).toBeCloseTo(20, 4);
    expect(res.containers[0].fitsSingle).toBe(true);
    expect(res.recommendation).toContain("20' GP");
  });

  it('uses actual weight for sea W/M when cargo is dense and heavy', () => {
    const res = calculateCbm([
      {
        id: '1',
        label: 'Steel Bolts',
        lengthCm: 30,
        widthCm: 30,
        heightCm: 20,
        qty: 100,
        weightPerCartonKg: 35,
      },
    ]);

    // 1.8 CBM vs 3.5 metric tons
    expect(res.totalCbm).toBeCloseTo(1.8, 4);
    expect(res.seaLclChargeableWm).toBeCloseTo(3.5, 4);
  });
});

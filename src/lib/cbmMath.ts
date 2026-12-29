import type { CartonRow } from '../types/exim';

export interface ContainerSpec {
  code: '20GP' | '40GP' | '40HC';
  label: string;
  innerDims: string;
  practicalCbm: number;
  maxCbm: number;
  maxPayloadKg: number;
}

export const CONTAINER_SPECS: ContainerSpec[] = [
  {
    code: '20GP',
    label: "20' Standard (GP)",
    innerDims: '589 × 235 × 239 cm',
    practicalCbm: 28,
    maxCbm: 33.2,
    maxPayloadKg: 21700,
  },
  {
    code: '40GP',
    label: "40' Standard (GP)",
    innerDims: '1203 × 235 × 239 cm',
    practicalCbm: 58,
    maxCbm: 67.7,
    maxPayloadKg: 26500,
  },
  {
    code: '40HC',
    label: "40' High Cube (HC)",
    innerDims: '1203 × 235 × 269 cm',
    practicalCbm: 68,
    maxCbm: 76.4,
    maxPayloadKg: 26300,
  },
];

export interface ContainerFitResult {
  spec: ContainerSpec;
  volumeFillPct: number;
  weightFillPct: number;
  containersNeeded: number;
  fitsSingle: boolean;
}

export interface CbmCalcResult {
  totalCartons: number;
  totalCbm: number;
  totalWeightKg: number;
  airVolumetricKg: number;
  airChargeableKg: number;
  seaLclChargeableWm: number;
  containers: ContainerFitResult[];
  recommendation: string;
  rowMetrics: { id: string; rowCbm: number; rowWeightKg: number }[];
}

export function calculateCbm(rows: CartonRow[]): CbmCalcResult {
  const rowMetrics = rows.map((row) => {
    const qty = Math.max(0, row.qty);
    const l = Math.max(0, row.lengthCm);
    const w = Math.max(0, row.widthCm);
    const h = Math.max(0, row.heightCm);
    const wt = Math.max(0, row.weightPerCartonKg);
    const rowCbm = ((l * w * h) / 1_000_000) * qty;
    const rowWeightKg = wt * qty;
    return { id: row.id, rowCbm, rowWeightKg };
  });

  const totalCartons = rows.reduce((s, r) => s + Math.max(0, r.qty), 0);
  const totalCbm = rowMetrics.reduce((s, r) => s + r.rowCbm, 0);
  const totalWeightKg = rowMetrics.reduce((s, r) => s + r.rowWeightKg, 0);

  // Air cargo volumetric divisor 6000 (cm3 -> kg), equals CBM * 166.667
  const airVolumetricKg = (totalCbm * 1_000_000) / 6000;
  const airChargeableKg = Math.max(totalWeightKg, airVolumetricKg);

  // Sea LCL W/M (Weight or Measure): 1 CBM = 1000 kg (minimum 1 R/T)
  const weightTons = totalWeightKg / 1000;
  const seaLclChargeableWm = totalCbm === 0 && totalWeightKg === 0 ? 0 : Math.max(1, totalCbm, weightTons);

  const containers: ContainerFitResult[] = CONTAINER_SPECS.map((spec) => {
    const volumeFillPct = spec.practicalCbm > 0 ? (totalCbm / spec.practicalCbm) * 100 : 0;
    const weightFillPct = spec.maxPayloadKg > 0 ? (totalWeightKg / spec.maxPayloadKg) * 100 : 0;
    const byVol = Math.ceil(totalCbm / spec.practicalCbm);
    const byWt = Math.ceil(totalWeightKg / spec.maxPayloadKg);
    const containersNeeded = Math.max(byVol, byWt, totalCbm > 0 || totalWeightKg > 0 ? 1 : 0);
    const fitsSingle = totalCbm <= spec.practicalCbm && totalWeightKg <= spec.maxPayloadKg;
    return {
      spec,
      volumeFillPct,
      weightFillPct,
      containersNeeded,
      fitsSingle,
    };
  });

  let recommendation = 'Masukkan dimensi karton untuk melihat rekomendasi kontainer.';
  if (totalCbm > 0 || totalWeightKg > 0) {
    if (totalCbm <= 14 && totalWeightKg <= 10000) {
      recommendation = `Rekomendasi: Sea LCL (${seaLclChargeableWm.toFixed(2)} R/T W/M)${
        airChargeableKg <= 150 ? ' atau Air Freight jika mendesak' : ''
      }.`;
    } else if (containers[0].fitsSingle) {
      recommendation = `Rekomendasi: 1 × 20' GP (utilisasi ruang ${containers[0].volumeFillPct.toFixed(0)}%, berat ${containers[0].weightFillPct.toFixed(0)}%).`;
    } else if (containers[1].fitsSingle) {
      recommendation = `Rekomendasi: 1 × 40' GP (utilisasi ruang ${containers[1].volumeFillPct.toFixed(0)}%, berat ${containers[1].weightFillPct.toFixed(0)}%).`;
    } else if (containers[2].fitsSingle) {
      recommendation = `Rekomendasi: 1 × 40' HC (utilisasi ruang ${containers[2].volumeFillPct.toFixed(0)}%, berat ${containers[2].weightFillPct.toFixed(0)}%).`;
    } else {
      recommendation = `Rekomendasi: ${containers[2].containersNeeded} × 40' HC (kapasitas praktis terlampaui untuk 1 kontainer).`;
    }
  }

  return {
    totalCartons,
    totalCbm,
    totalWeightKg,
    airVolumetricKg,
    airChargeableKg,
    seaLclChargeableWm,
    containers,
    recommendation,
    rowMetrics,
  };
}

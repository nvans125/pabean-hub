import { describe, expect, it } from 'vitest';
import { addDaysIso, buildShipmentsCsv, getChecklistProgress, getFreeTimeStatus } from '../format';
import { createSeedShipments } from '../../data/seedData';

describe('format helpers', () => {
  it('computes free time urgency accurately against a reference date', () => {
    const [base] = createSeedShipments();
    const s = { ...base, status: 'BILLING' as const, dischargeDate: '2026-12-20', freeTimeDays: 7 };

    expect(getFreeTimeStatus(s, '2026-12-25').urgency).toBe('CRITICAL');
    expect(getFreeTimeStatus(s, '2026-12-25').label).toBe('Sisa 2 hr');
    expect(getFreeTimeStatus(s, '2026-12-29').urgency).toBe('OVERDUE');
    expect(getFreeTimeStatus(s, '2026-12-21').urgency).toBe('SAFE');
    expect(addDaysIso('2026-12-20', 7)).toBe('2026-12-27');
  });

  it('builds Excel-friendly UTF-8 BOM CSV and tracks checklist progress', () => {
    const shipments = createSeedShipments();
    const csv = buildShipmentsCsv(shipments);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Nama Project');
    expect(csv).toContain('No. Aju');
    expect(csv).toContain('PT Sinar Baja Mandiri');

    const prog = getChecklistProgress(shipments[0]);
    expect(prog.total).toBeGreaterThan(0);
    expect(prog.done).toBeLessThanOrEqual(prog.total);
  });
});

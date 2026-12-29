import { describe, expect, it } from 'vitest';
import {
  COMPANIES,
  getOptionSpec,
  isAutoFilledDoc,
  isBc25Active,
} from '../companyRules';
import { buildReminders } from '../reminders';
import { getChecklistProgress, addDaysIso, getTodayIso } from '../format';
import { createSeedShipments } from '../../data/seedData';

describe('companyRules', () => {
  it('defines the exact 3 importer companies', () => {
    expect(COMPANIES.map((c) => c.name)).toEqual([
      'PT. Artha Adipersada',
      'PT. Agro Mandiri Abadi',
      'CV. Sarana Inti Maju',
    ]);
  });

  it('auto-fills SURAT KEPUTUSAN for AA BC 2.3 and activates LS only when BC 2.5 is enabled', () => {
    const docsOff = getOptionSpec('AA_BC23').buildDocs({ hasBc25: false });
    const sk = docsOff.find((d) => d.id === 'doc-SURAT_KEPUTUSAN');
    const lsOff = docsOff.find((d) => d.id === 'doc-LS');
    expect(sk?.checked).toBe(true);
    expect(sk && isAutoFilledDoc(sk)).toBe(true);
    expect(lsOff?.required).toBe(false);

    const docsOn = getOptionSpec('AA_BC23').buildDocs({ hasBc25: true });
    const lsOn = docsOn.find((d) => d.id === 'doc-LS');
    expect(lsOn?.required).toBe(true);
  });

  it('creates exact checklists for AMA Opsi 1 (SKI) and Opsi 2 (Karantina)', () => {
    const ski = getOptionSpec('AMA_SKI').buildDocs();
    expect(ski.map((d) => d.id)).toEqual(['doc-BL', 'doc-INVPL', 'doc-ECOO', 'doc-SKI']);

    const kar = getOptionSpec('AMA_KARANTINA').buildDocs();
    expect(kar.map((d) => d.id)).toEqual([
      'doc-BL',
      'doc-INVPL',
      'doc-ECOO',
      'doc-COA',
      'doc-PHYTO',
      'doc-HEALTH',
      'doc-PRIOR',
    ]);
  });

  it('treats SIM LARTAS DI as optional unless needed', () => {
    const docsOff = getOptionSpec('SIM_BC20').buildDocs({ needsLartasDi: false });
    expect(docsOff.find((d) => d.id === 'doc-LARTAS_DI')?.required).toBe(false);
    const prog = getChecklistProgress({
      ...createSeedShipments()[3],
      checklist: docsOff,
    });
    expect(prog.total).toBe(3);

    const docsOn = getOptionSpec('SIM_BC20').buildDocs({ needsLartasDi: true });
    expect(docsOn.find((d) => d.id === 'doc-LARTAS_DI')?.required).toBe(true);
  });
});

describe('reminders', () => {
  it('detects incomplete docs, closing alerts, and ETA alerts across seed projects', () => {
    const seeds = createSeedShipments();
    expect(isBc25Active(seeds[0])).toBe(true);

    const today = getTodayIso();
    const res = buildReminders([
      { ...seeds[0], eta: addDaysIso(today, 2), dischargeDate: '' },
      { ...seeds[2], targetClosingDate: addDaysIso(today, -1) },
    ]);
    expect(res.docIncomplete.length).toBe(2);
    expect(res.closingAlerts.length).toBeGreaterThan(0);
    expect(res.etaAlerts.length).toBe(1);
  });
});

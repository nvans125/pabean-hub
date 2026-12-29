import { describe, expect, it } from 'vitest';
import {
  COMPANIES,
  buildBc25Checklist,
  buildBc25FromParent,
  canCloseShipment,
  findBc23Parent,
  findBc25Child,
  getDisplayDocType,
  getLaneLabelForDoc,
  getOptionSpec,
  getWorkflowSteps,
  hasCheckedInvoiceInterchange,
  isAutoFilledDoc,
  isBc25Active,
  upsertInvoiceInterchangeItem,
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

  it('auto-fills SURAT KEPUTUSAN and requires INVOICE INTERCHANGE for AA BC 2.3', () => {
    const docsOff = getOptionSpec('AA_BC23').buildDocs({ hasBc25: false });
    const sk = docsOff.find((d) => d.id === 'doc-SURAT_KEPUTUSAN');
    const interchange = docsOff.find((d) => d.id === 'doc-INVOICE_INTERCHANGE');
    const lsOff = docsOff.find((d) => d.id === 'doc-LS');
    expect(sk?.checked).toBe(true);
    expect(sk && isAutoFilledDoc(sk)).toBe(true);
    expect(interchange?.required).toBe(true);
    expect(interchange?.checked).toBe(false);
    expect(lsOff?.required).toBe(false);

    const docsOn = getOptionSpec('AA_BC23').buildDocs({ hasBc25: true });
    const lsOn = docsOn.find((d) => d.id === 'doc-LS');
    expect(lsOn?.required).toBe(true);
  });

  it('blocks closing BC 2.3 until INVOICE INTERCHANGE is checked', () => {
    const docs = getOptionSpec('AA_BC23').buildDocs({ hasBc25: false });
    expect(canCloseShipment({ docType: 'BC 2.3', checklist: docs }).allowed).toBe(false);

    const checked = upsertInvoiceInterchangeItem(docs, true);
    expect(hasCheckedInvoiceInterchange(checked)).toBe(true);
    expect(canCloseShipment({ docType: 'BC 2.3', checklist: checked }).allowed).toBe(true);

    // Works for legacy BC 2.3 projects that did not yet have doc-INVOICE_INTERCHANGE
    const legacy = docs.filter((d) => d.id !== 'doc-INVOICE_INTERCHANGE');
    expect(canCloseShipment({ docType: 'BC 2.3', checklist: legacy }).allowed).toBe(false);
    expect(
      canCloseShipment({
        docType: 'BC 2.3',
        checklist: upsertInvoiceInterchangeItem(legacy, true),
      }).allowed
    ).toBe(true);
  });

  it('builds BC 2.5 form with INVPL, SC, ECOO, LS and maps lanes to SPPB/SPJK/SPJM', () => {
    const bc25Docs = buildBc25Checklist();
    expect(bc25Docs.map((d) => d.id)).toEqual([
      'doc-BC25_INVPL',
      'doc-BC25_SC',
      'doc-BC25_ECOO',
      'doc-BC25_LS',
    ]);
    expect(getLaneLabelForDoc('HIJAU', 'BC 2.3')).toBe('SPPB');
    expect(getLaneLabelForDoc('BELUM', 'BC 2.3')).toBe('SPPB');
    expect(getLaneLabelForDoc('HIJAU', 'BC 2.5')).toBe('SPPB');
    expect(getLaneLabelForDoc('KUNING', 'BC 2.5')).toBe('SPJK');
    expect(getLaneLabelForDoc('MERAH', 'BC 2.5')).toBe('SPJM');
    expect(getLaneLabelForDoc('HIJAU', 'PIB 2.0')).toBe('Jalur Hijau');

    const parent = createSeedShipments()[0];
    const child = buildBc25FromParent(parent, '2026-12-29', 'shp-aa-001-bc25');
    expect(child.docType).toBe('BC 2.5');
    expect(child.incoterm).toBe('CIF');
    expect(getDisplayDocType(child)).toBe('BC 2.5');
    expect(child.billingCode).toBe('');
    expect(child.billingPaid).toBe(false);
    expect(child.estimatedDutyIdr).toBe(0);
    expect(findBc25Child(parent, [parent, child])?.id).toBe(child.id);
    expect(findBc23Parent(child, [parent, child])?.id).toBe(parent.id);
    expect(getWorkflowSteps('AA', 'BC 2.5').map((s) => s.label)).toEqual([
      '1. Dok. BC 2.5',
      '2. Sending PIB',
      '3. Bayar Billing',
      '4. Penjaluran',
      '5. SPPB / Selesai',
    ]);
    expect(getWorkflowSteps('AA', 'BC 2.5').some((s) => s.status === 'DONE')).toBe(false);

    const sppbReminders = buildReminders([
      {
        ...child,
        billingCode: '820261229000123',
        billingPaid: true,
        lane: 'HIJAU',
        status: 'RELEASED',
        targetClosingDate: addDaysIso(getTodayIso(), -2),
      },
    ]);
    expect(sppbReminders.closingAlerts.length).toBe(0);
    expect(sppbReminders.docIncomplete.length).toBe(0);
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

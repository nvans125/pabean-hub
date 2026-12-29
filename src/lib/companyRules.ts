import type { ChecklistItem, DocType, Shipment, ShipmentStatus } from '../types/exim';

export type CompanyCode = 'AA' | 'AMA' | 'SIM';
export type ProjectOptionCode = 'AA_BC23' | 'AMA_SKI' | 'AMA_KARANTINA' | 'SIM_BC20';

export interface CompanySpec {
  code: CompanyCode;
  name: string;
  shortLabel: string;
  displayDocType: string;
  storageDocType: DocType;
  accentColor: string;
  description: string;
}

export interface ProjectOptionSpec {
  code: ProjectOptionCode;
  companyCode: CompanyCode;
  label: string;
  displayDocType: string;
  storageDocType: DocType;
  hint: string;
  buildDocs: (opts?: { hasBc25?: boolean; needsLartasDi?: boolean; skRef?: string }) => ChecklistItem[];
}

export const COMPANIES: CompanySpec[] = [
  {
    code: 'AA',
    name: 'PT. Artha Adipersada',
    shortLabel: 'AA',
    displayDocType: 'BC 2.3',
    storageDocType: 'BC 2.3',
    accentColor: '#0d7377',
    description: 'Impor BC 2.3 (Surat Keputusan otomatis terisi) dengan lanjutan BC 2.5 (dokumen LS).',
  },
  {
    code: 'AMA',
    name: 'PT. Agro Mandiri Abadi',
    shortLabel: 'AMA',
    displayDocType: 'BC 2.0',
    storageDocType: 'PIB 2.0',
    accentColor: '#138462',
    description: 'Impor BC 2.0 dengan 2 opsi: Lartas SKI atau Karantina (COA, Phyto, Health, Prior).',
  },
  {
    code: 'SIM',
    name: 'CV. Sarana Inti Maju',
    shortLabel: 'SIM',
    displayDocType: 'BC 2.0',
    storageDocType: 'PIB 2.0',
    accentColor: '#1d4ed8',
    description: 'Impor BC 2.0 (BL, INVPL, ECOO) serta Lartas DI opsional jika dibutuhkan.',
  },
];

export const COMPANY_BY_CODE: Record<CompanyCode, CompanySpec> = {
  AA: COMPANIES[0],
  AMA: COMPANIES[1],
  SIM: COMPANIES[2],
};

export const PROJECT_OPTIONS: ProjectOptionSpec[] = [
  {
    code: 'AA_BC23',
    companyCode: 'AA',
    label: 'BC 2.3 (Lanjutan BC 2.5 + LS)',
    displayDocType: 'BC 2.3',
    storageDocType: 'BC 2.3',
    hint: 'Dokumen BL, INVPL, ECOO, SURAT KEPUTUSAN (otomatis terisi), dan INVOICE INTERCHANGE (wajib sebelum Closing). Lanjutan BC 2.5 (LS & kode billing) tersedia di dalam project.',
    buildDocs: ({ hasBc25 = false, skRef = '' } = {}) => [
      { id: 'doc-BL', label: 'BL (Bill of Lading)', category: 'WAJIB', required: true, checked: false },
      { id: 'doc-INVPL', label: 'INVPL (Invoice & Packing List)', category: 'WAJIB', required: true, checked: false },
      { id: 'doc-ECOO', label: 'ECOO (e-COO / SKA)', category: 'SKA_FTA', required: true, checked: false },
      {
        id: 'doc-SURAT_KEPUTUSAN',
        label: 'SURAT KEPUTUSAN',
        category: 'KEPABEANAN',
        required: true,
        checked: true,
        note: skRef.trim() ? `Otomatis terisi • ${skRef.trim()}` : 'Otomatis terisi',
      },
      {
        id: 'doc-INVOICE_INTERCHANGE',
        label: 'INVOICE INTERCHANGE',
        category: 'WAJIB',
        required: true,
        checked: false,
        note: 'Wajib ada sebelum Closing',
      },
      {
        id: 'doc-LS',
        label: 'LS (Laporan Surveyor — untuk BC 2.5)',
        category: 'LARTAS',
        required: hasBc25,
        checked: false,
        note: hasBc25 ? 'BC 2.5 Aktif' : 'Nonaktif (aktifkan jika ada BC 2.5)',
      },
    ],
  },
  {
    code: 'AMA_SKI',
    companyCode: 'AMA',
    label: 'Opsi 1 — BC 2.0 Lartas SKI',
    displayDocType: 'BC 2.0',
    storageDocType: 'PIB 2.0',
    hint: 'Untuk impor BC 2.0 PT. Agro Mandiri Abadi yang menggunakan lartas SKI.',
    buildDocs: () => [
      { id: 'doc-BL', label: 'BL (Bill of Lading)', category: 'WAJIB', required: true, checked: false },
      { id: 'doc-INVPL', label: 'INVPL (Invoice & Packing List)', category: 'WAJIB', required: true, checked: false },
      { id: 'doc-ECOO', label: 'ECOO (e-COO / SKA)', category: 'SKA_FTA', required: true, checked: false },
      { id: 'doc-SKI', label: 'SKI (Surat Keterangan Impor)', category: 'LARTAS', required: true, checked: false },
    ],
  },
  {
    code: 'AMA_KARANTINA',
    companyCode: 'AMA',
    label: 'Opsi 2 — BC 2.0 Karantina',
    displayDocType: 'BC 2.0',
    storageDocType: 'PIB 2.0',
    hint: 'Untuk impor BC 2.0 PT. Agro Mandiri Abadi yang mengharuskan dokumen karantina lengkap.',
    buildDocs: () => [
      { id: 'doc-BL', label: 'BL (Bill of Lading)', category: 'WAJIB', required: true, checked: false },
      { id: 'doc-INVPL', label: 'INVPL (Invoice & Packing List)', category: 'WAJIB', required: true, checked: false },
      { id: 'doc-ECOO', label: 'ECOO (e-COO / SKA)', category: 'SKA_FTA', required: true, checked: false },
      { id: 'doc-COA', label: 'COA (Certificate of Analysis)', category: 'LARTAS', required: true, checked: false },
      { id: 'doc-PHYTO', label: 'PHYTO (Phytosanitary Certificate)', category: 'LARTAS', required: true, checked: false },
      { id: 'doc-HEALTH', label: 'HEALTH (Health Certificate)', category: 'LARTAS', required: true, checked: false },
      { id: 'doc-PRIOR', label: 'PRIOR (Prior Notice)', category: 'LARTAS', required: true, checked: false },
    ],
  },
  {
    code: 'SIM_BC20',
    companyCode: 'SIM',
    label: 'BC 2.0 (Lartas DI Opsional)',
    displayDocType: 'BC 2.0',
    storageDocType: 'PIB 2.0',
    hint: 'Dokumen BL, INVPL, ECOO wajib. LARTAS DI bisa diaktifkan jika dibutuhkan untuk project ini.',
    buildDocs: ({ needsLartasDi = false } = {}) => [
      { id: 'doc-BL', label: 'BL (Bill of Lading)', category: 'WAJIB', required: true, checked: false },
      { id: 'doc-INVPL', label: 'INVPL (Invoice & Packing List)', category: 'WAJIB', required: true, checked: false },
      { id: 'doc-ECOO', label: 'ECOO (e-COO / SKA)', category: 'SKA_FTA', required: true, checked: false },
      {
        id: 'doc-LARTAS_DI',
        label: 'LARTAS DI (Jika Dibutuhkan)',
        category: 'LARTAS',
        required: needsLartasDi,
        checked: false,
        note: needsLartasDi ? 'Dibutuhkan' : 'Opsional (tidak dibutuhkan)',
      },
    ],
  },
];

export function optionsForCompany(code: CompanyCode): ProjectOptionSpec[] {
  return PROJECT_OPTIONS.filter((o) => o.companyCode === code);
}

export function getOptionSpec(code: ProjectOptionCode): ProjectOptionSpec {
  return PROJECT_OPTIONS.find((o) => o.code === code) ?? PROJECT_OPTIONS[0];
}

export function detectCompanyCode(shipment: Pick<Shipment, 'importerName' | 'docType'>): CompanyCode | null {
  const n = (shipment.importerName || '').toLowerCase();
  if (n.includes('artha adipersada') || n === 'aa') return 'AA';
  if (n.includes('agro mandiri abadi') || n === 'ama') return 'AMA';
  if (n.includes('sarana inti maju') || n === 'sim') return 'SIM';
  if (shipment.docType === 'BC 2.3') return 'AA';
  return null;
}

export function getDisplayDocType(shipment: Pick<Shipment, 'importerName' | 'docType'>): string {
  const co = detectCompanyCode(shipment);
  if (co === 'AA') return 'BC 2.3';
  if (co === 'AMA' || co === 'SIM') return 'BC 2.0';
  return shipment.docType === 'PIB 2.0' ? 'BC 2.0' : shipment.docType;
}

export function getProjectOptionLabel(shipment: Shipment): string | null {
  const co = detectCompanyCode(shipment);
  if (co !== 'AMA') return null;
  const hasKarantina = shipment.checklist.some(
    (c) =>
      c.id === 'doc-COA' ||
      c.id === 'doc-PHYTO' ||
      c.id === 'doc-HEALTH' ||
      c.id === 'doc-PRIOR' ||
      /\b(COA|PHYTO|HEALTH|PRIOR)\b/i.test(c.label)
  );
  if (hasKarantina) return 'Opsi 2: Karantina';
  const hasSki = shipment.checklist.some((c) => c.id === 'doc-SKI' || /\bSKI\b/i.test(c.label));
  if (hasSki) return 'Opsi 1: Lartas SKI';
  return null;
}

export function isBc25Active(shipment: Shipment): boolean {
  const ls = shipment.checklist.find((c) => c.id === 'doc-LS' || /\bLS\b/i.test(c.label));
  return Boolean(ls?.required);
}

export function getWorkflowSteps(
  companyCode: CompanyCode | null
): { status: ShipmentStatus; label: string }[] {
  if (companyCode === 'AA') {
    return [
      { status: 'DRAFT', label: '1. Dok. BC 2.3' },
      { status: 'SUBMITTED', label: '2. Submit BC 2.3' },
      { status: 'DOC_COMPLETE', label: '3. Masuk KB/TPB' },
      { status: 'BILLING', label: '4. BC 2.5 & LS' },
      { status: 'RELEASED', label: '5. SPPB / Keluar' },
      { status: 'DONE', label: '6. Closing' },
    ];
  }
  return [
    { status: 'DRAFT', label: '1. Persiapan Dok.' },
    { status: 'SUBMITTED', label: '2. Submit BC 2.0' },
    { status: 'DOC_COMPLETE', label: '3. Validasi / Jalur' },
    { status: 'BILLING', label: '4. Billing & Bayar' },
    { status: 'RELEASED', label: '5. SPPB & Bongkar' },
    { status: 'DONE', label: '6. Closing' },
  ];
}

export function getStageShortLabel(shipment: Pick<Shipment, 'importerName' | 'docType' | 'status'>): string {
  const co = detectCompanyCode(shipment);
  const steps = getWorkflowSteps(co);
  const found = steps.find((st) => st.status === shipment.status);
  if (found) return found.label;
  if (shipment.status === 'INSPECTION') return co === 'AA' ? '4. BC 2.5 & LS' : '4. Pemeriksaan';
  return shipment.status;
}

export function isAutoFilledDoc(item: ChecklistItem): boolean {
  return (
    item.id === 'doc-SURAT_KEPUTUSAN' ||
    (item.note?.toLowerCase().includes('otomatis terisi') ?? false)
  );
}

export const INVOICE_INTERCHANGE_ID = 'doc-INVOICE_INTERCHANGE';

export function isInvoiceInterchangeItem(item: ChecklistItem): boolean {
  return item.id === INVOICE_INTERCHANGE_ID || /invoice\s*interchange/i.test(item.label);
}

export function hasCheckedInvoiceInterchange(checklist: ChecklistItem[]): boolean {
  return checklist.some((c) => isInvoiceInterchangeItem(c) && c.checked);
}

export function upsertInvoiceInterchangeItem(
  checklist: ChecklistItem[],
  checked: boolean
): ChecklistItem[] {
  const idx = checklist.findIndex((c) => isInvoiceInterchangeItem(c));
  if (idx >= 0) {
    return checklist.map((c, i) =>
      i === idx
        ? {
            ...c,
            required: true,
            checked,
            note: checked ? 'Lengkap' : 'Wajib ada sebelum Closing',
          }
        : c
    );
  }
  return [
    ...checklist,
    {
      id: INVOICE_INTERCHANGE_ID,
      label: 'INVOICE INTERCHANGE',
      category: 'WAJIB',
      required: true,
      checked,
      note: checked ? 'Lengkap' : 'Wajib ada sebelum Closing',
    },
  ];
}

export function canCloseShipment(
  shipment: Pick<Shipment, 'docType' | 'checklist'>
): { allowed: boolean; reason?: string } {
  const requiresInterchange =
    shipment.docType === 'BC 2.3' || shipment.checklist.some((c) => isInvoiceInterchangeItem(c));
  if (requiresInterchange && !hasCheckedInvoiceInterchange(shipment.checklist)) {
    return {
      allowed: false,
      reason: 'INVOICE INTERCHANGE belum ada / belum dicentang. Project tidak bisa Closing sebelum INVOICE INTERCHANGE tersedia.',
    };
  }
  return { allowed: true };
}

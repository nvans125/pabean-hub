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
  if (shipment.docType === 'BC 2.5') return 'BC 2.5';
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
  if (shipment.docType === 'BC 2.5') return true;
  const ls = shipment.checklist.find((c) => c.id === 'doc-LS' || /\bLS\b/i.test(c.label));
  return Boolean(ls?.required);
}

export function isBc25SppbComplete(
  shipment: Pick<Shipment, 'docType' | 'status' | 'lane'>
): boolean {
  return (
    shipment.docType === 'BC 2.5' &&
    (shipment.status === 'RELEASED' || shipment.status === 'DONE' || shipment.lane === 'HIJAU')
  );
}

export function isShipmentComplete(
  shipment: Pick<Shipment, 'docType' | 'status' | 'lane'>
): boolean {
  return shipment.status === 'DONE' || isBc25SppbComplete(shipment);
}

export function getWorkflowSteps(
  companyCode: CompanyCode | null,
  docType?: DocType
): { status: ShipmentStatus; label: string }[] {
  if (docType === 'BC 2.5') {
    return [
      { status: 'DRAFT', label: '1. Dok. BC 2.5' },
      { status: 'SUBMITTED', label: '2. Sending PIB' },
      { status: 'BILLING', label: '3. Bayar Billing' },
      { status: 'INSPECTION', label: '4. Penjaluran' },
      { status: 'RELEASED', label: '5. SPPB / Selesai' },
    ];
  }
  if (companyCode === 'AA') {
    return [
      { status: 'DRAFT', label: '1. Dok. BC 2.3' },
      { status: 'SUBMITTED', label: '2. Submit BC 2.3' },
      { status: 'DOC_COMPLETE', label: '3. Masuk KB/TPB' },
      { status: 'BILLING', label: '4. Lanjut BC 2.5' },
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
  const steps = getWorkflowSteps(co, shipment.docType);
  const found = steps.find((st) => st.status === shipment.status);
  if (found) return found.label;
  if (shipment.docType === 'BC 2.5') {
    if (shipment.status === 'DONE') return '5. SPPB / Selesai';
    if (shipment.status === 'DOC_COMPLETE') return '1. Dok. BC 2.5';
  }
  if (shipment.status === 'INSPECTION') return shipment.docType === 'BC 2.5' ? '4. Penjaluran' : co === 'AA' ? '4. Lanjut BC 2.5' : '4. Pemeriksaan';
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

export const BC25_LANE_OPTIONS: { value: Shipment['lane']; code: string; label: string; description: string }[] = [
  { value: 'BELUM', code: 'BELUM', label: 'Belum Penjaluran', description: 'Menunggu respon penjaluran' },
  { value: 'HIJAU', code: 'SPPB', label: 'SPPB', description: 'Surat Persetujuan Pengeluaran Barang (Jalur Hijau)' },
  { value: 'KUNING', code: 'SPJK', label: 'SPJK', description: 'Surat Pemberitahuan Jalur Kuning' },
  { value: 'MERAH', code: 'SPJM', label: 'SPJM', description: 'Surat Pemberitahuan Jalur Merah' },
];

export function getLaneLabelForDoc(lane: Shipment['lane'], docType?: DocType): string {
  if (docType === 'BC 2.3' && (lane === 'HIJAU' || lane === 'BELUM')) {
    return 'SPPB';
  }
  if (docType === 'BC 2.5') {
    const found = BC25_LANE_OPTIONS.find((opt) => opt.value === lane);
    if (found) return found.label;
    if (lane === 'MITA_AEO') return 'MITA / AEO';
  }
  const defaults: Record<Shipment['lane'], string> = {
    BELUM: 'Belum Tetap',
    HIJAU: 'Jalur Hijau',
    KUNING: 'Jalur Kuning',
    MERAH: 'Jalur Merah',
    MITA_AEO: 'MITA / AEO',
  };
  return defaults[lane] ?? lane;
}

export function buildBc25Checklist(): ChecklistItem[] {
  return [
    { id: 'doc-BC25_INVPL', label: 'INVPL (Invoice & Packing List)', category: 'WAJIB', required: true, checked: false, note: 'Dokumen BC 2.5' },
    { id: 'doc-BC25_SC', label: 'SC', category: 'KEPABEANAN', required: true, checked: false, note: 'Dokumen BC 2.5' },
    { id: 'doc-BC25_ECOO', label: 'ECOO (e-COO / SKA)', category: 'SKA_FTA', required: true, checked: false, note: 'Dokumen BC 2.5' },
    { id: 'doc-BC25_LS', label: 'LS (Laporan Surveyor)', category: 'LARTAS', required: true, checked: false, note: 'Dokumen BC 2.5' },
  ];
}

export function buildBc25FromParent(parent: Shipment, todayIso: string, newId: string): Shipment {
  const baseCode = (parent.projectCode || 'AA').replace(/-BC25$/i, '');
  const refNote = `Lanjutan BC 2.5 dari BC 2.3 (${baseCode}${parent.noAju ? ` • Aju: ${parent.noAju}` : ''}).`;
  return {
    ...parent,
    id: newId,
    projectCode: `${baseCode}-BC25`,
    projectName: parent.projectName.includes('BC 2.5')
      ? parent.projectName
      : `${parent.projectName} — BC 2.5 (Keluar TPB)`,
    closedAt: '',
    docType: 'BC 2.5',
    incoterm: 'CIF',
    noAju: `000025-000000-${todayIso.replace(/-/g, '')}-${String(Math.floor(100000 + Math.random() * 899999))}`,
    nopen: '',
    nopenDate: '',
    estimatedDutyIdr: 0,
    billingCode: '',
    billingPaid: false,
    sppbNpeDate: '',
    lane: 'BELUM',
    status: 'DRAFT',
    notes: refNote,
    checklist: buildBc25Checklist(),
    createdAt: todayIso,
    updatedAt: todayIso,
  };
}

export function findBc25Child(parent: Shipment, allShipments: Shipment[]): Shipment | undefined {
  const baseCode = (parent.projectCode || '').replace(/-BC25$/i, '');
  if (!baseCode) return undefined;
  const expectedCode = `${baseCode}-BC25`.toLowerCase();
  return allShipments.find(
    (s) =>
      s.docType === 'BC 2.5' &&
      ((s.projectCode || '').toLowerCase() === expectedCode ||
        (s.notes || '').includes(`(${baseCode}`))
  );
}

export function findBc23Parent(bc25: Shipment, allShipments: Shipment[]): Shipment | undefined {
  const baseCode = (bc25.projectCode || '').replace(/-BC25$/i, '');
  if (!baseCode || baseCode === bc25.projectCode) return undefined;
  return allShipments.find(
    (s) => s.docType === 'BC 2.3' && (s.projectCode || '').toLowerCase() === baseCode.toLowerCase()
  );
}

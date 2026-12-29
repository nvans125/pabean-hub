export type NavTab =
  | 'overview'
  | 'projects'
  | 'shipments'
  | 'checklist'
  | 'calculator'
  | 'hscode'
  | 'cbm'
  | 'partners'
  | 'quotation'
  | 'settings';

export type ShipmentDirection = 'import' | 'export';

export type DocType = 'PIB 2.0' | 'BC 2.3' | 'BC 1.6' | 'PEB 3.0' | 'BC 2.5' | 'BC 4.0';

export type ShipmentMode = 'SEA_FCL' | 'SEA_LCL' | 'AIR';

export type ContainerSize = '20GP' | '40GP' | '40HC' | 'LCL' | 'AIR';

export type CustomsLane = 'BELUM' | 'HIJAU' | 'KUNING' | 'MERAH' | 'MITA_AEO';

export type ShipmentStatus =
  | 'DRAFT'
  | 'DOC_COMPLETE'
  | 'SUBMITTED'
  | 'BILLING'
  | 'INSPECTION'
  | 'RELEASED'
  | 'DONE';

export type CurrencyCode = 'USD' | 'EUR' | 'CNY' | 'JPY' | 'SGD' | 'KRW' | 'IDR';

export type Incoterm = 'FOB' | 'CIF' | 'CFR' | 'EXW' | 'DAP' | 'DDP';

export interface ChecklistItem {
  id: string;
  label: string;
  category: 'WAJIB' | 'KEPABEANAN' | 'SKA_FTA' | 'LARTAS' | 'LOGISTIK';
  required: boolean;
  checked: boolean;
  note?: string;
}

export interface Shipment {
  id: string;
  ownerId?: string;
  projectCode: string;
  projectName: string;
  targetClosingDate: string;
  closedAt: string;
  direction: ShipmentDirection;
  docType: DocType;
  noAju: string;
  nopen: string;
  nopenDate: string;
  blAwb: string;
  blDate: string;
  containerNo: string;
  containerSize: ContainerSize;
  mode: ShipmentMode;
  vesselFlight: string;
  importerName: string;
  counterpartyName: string;
  country: string;
  pol: string;
  pod: string;
  incoterm: Incoterm;
  commodity: string;
  hsCode: string;
  packages: number;
  grossWeightKg: number;
  cbm: number;
  currency: CurrencyCode;
  cifValue: number;
  estimatedDutyIdr: number;
  billingCode: string;
  billingPaid: boolean;
  eta: string;
  dischargeDate: string;
  freeTimeDays: number;
  sppbNpeDate: string;
  lane: CustomsLane;
  status: ShipmentStatus;
  pic: string;
  notes: string;
  checklist: ChecklistItem[];
  createdAt: string;
  updatedAt: string;
}

export type PartnerType = 'IMPORTIR' | 'SUPPLIER' | 'FORWARDER' | 'PPJK_AGENT';

export interface Partner {
  id: string;
  ownerId?: string;
  type: PartnerType;
  name: string;
  pic: string;
  phone: string;
  email: string;
  country: string;
  city: string;
  npwp?: string;
  nib?: string;
  apiType?: 'API-U' | 'API-P' | 'N/A';
  statusTag?: 'MITA' | 'AEO' | 'PRIORITAS' | 'REGULER';
  address: string;
  notes: string;
}

export interface HsCodeEntry {
  id: string;
  ownerId?: string;
  code: string;
  description: string;
  category: string;
  bmMfn: number;
  bmFta: number;
  ftaScheme: string;
  bmt: number;
  ppn: number;
  pph22Api: number;
  pph22NonApi: number;
  isLartas: boolean;
  lartasAgencies: string[];
  requiredDocs: string[];
  notes: string;
  isCustom?: boolean;
}

export type PpnMode = 'PPN_11' | 'DPP_NILAI_LAIN' | 'PPN_12' | 'BEBAS';

export type Pph22Mode = 'API_2_5' | 'NON_API_7_5' | 'KHUSUS_7_5' | 'KHUSUS_10' | 'BEBAS_0';

export interface CalcItemRow {
  id: string;
  hsCode: string;
  description: string;
  goodsValue: number;
  bmMfnRate: number;
  bmFtaRate: number;
  bmtRate: number;
  cukaiIdr: number;
  ppnbmRate: number;
}

export interface LocalCharge {
  id: string;
  label: string;
  amountIdr: number;
}

export interface SavedCalculation {
  id: string;
  ownerId?: string;
  title: string;
  createdAt: string;
  currency: CurrencyCode;
  ndpbm: number;
  cifForeign: number;
  totalBillingIdr: number;
  totalLandedCostIdr: number;
  ftaApplied: boolean;
  savingsIdr: number;
}

export interface CartonRow {
  id: string;
  label: string;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  qty: number;
  weightPerCartonKg: number;
}

export interface QuotationItem {
  id: string;
  group: 'KEPABEANAN' | 'PORT_CHARGES' | 'TRANSPORT' | 'REIMBURSE';
  description: string;
  unit: string;
  qty: number;
  unitPriceIdr: number;
  taxable: boolean;
}

export interface QuotationDraft {
  quoteNo: string;
  date: string;
  validDays: number;
  clientName: string;
  clientPic: string;
  referenceNo: string;
  route: string;
  containerInfo: string;
  items: QuotationItem[];
  applyPpnJasa: boolean;
  notes: string;
}

export interface CompanyProfile {
  name: string;
  tagline: string;
  ppjkLicense: string;
  npwp: string;
  address: string;
  phone: string;
  email: string;
  bankInfo: string;
  defaultPic: string;
}

export interface EximWorkspaceState {
  version: number;
  shipments: Shipment[];
  partners: Partner[];
  hsCodes: HsCodeEntry[];
  ndpbmRates: Record<CurrencyCode, number>;
  savedCalculations: SavedCalculation[];
  company: CompanyProfile;
  quotation: QuotationDraft;
}

export const SHIPMENT_STATUS_ORDER: ShipmentStatus[] = [
  'DRAFT',
  'DOC_COMPLETE',
  'SUBMITTED',
  'BILLING',
  'INSPECTION',
  'RELEASED',
  'DONE',
];

export const SHIPMENT_STATUS_LABEL: Record<ShipmentStatus, string> = {
  DRAFT: 'Draft Dokumen',
  DOC_COMPLETE: 'Dokumen Lengkap',
  SUBMITTED: 'Submit CEISA',
  BILLING: 'Kode Billing',
  INSPECTION: 'Pemeriksaan',
  RELEASED: 'SPPB / NPE',
  DONE: 'Closing / Selesai',
};

export const LANE_LABEL: Record<CustomsLane, string> = {
  BELUM: 'Belum Tetap',
  HIJAU: 'Jalur Hijau',
  KUNING: 'Jalur Kuning',
  MERAH: 'Jalur Merah',
  MITA_AEO: 'MITA / AEO',
};

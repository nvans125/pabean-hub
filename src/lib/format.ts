import type { CurrencyCode, Shipment } from '../types/exim';

export function formatIdr(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatIdrCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) {
    return `Rp ${(value / 1_000_000_000).toFixed(2).replace('.', ',')} M`;
  }
  if (abs >= 1_000_000) {
    return `Rp ${(value / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  }
  return formatIdr(value);
}

export function formatFx(value: number, currency: CurrencyCode): string {
  if (currency === 'IDR') return formatIdr(value);
  const decimals = currency === 'JPY' || currency === 'KRW' ? 0 : 2;
  return `${currency} ${new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number.isFinite(value) ? value : 0)}`;
}

export function formatNumber(value: number, decimals = 0): string {
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatDateId(isoDate: string): string {
  if (!isoDate) return '—';
  const parsed = new Date(`${isoDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function daysDiffFromToday(targetIso: string, referenceIso?: string): number | null {
  if (!targetIso) return null;
  const ref = new Date(`${(referenceIso || getTodayIso()).slice(0, 10)}T00:00:00`);
  const target = new Date(`${targetIso.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(ref.getTime()) || Number.isNaN(target.getTime())) return null;
  return Math.round((target.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24));
}

export interface FreeTimeStatus {
  deadlineDate: string;
  daysLeft: number;
  urgency: 'OVERDUE' | 'CRITICAL' | 'WARNING' | 'SAFE' | 'NONE';
  label: string;
}

export function getFreeTimeStatus(shipment: Shipment, referenceIsoDate?: string): FreeTimeStatus {
  if (shipment.status === 'DONE' || shipment.direction === 'export') {
    return { deadlineDate: '', daysLeft: 999, urgency: 'NONE', label: '—' };
  }
  const baseDate = shipment.dischargeDate || shipment.eta;
  if (!baseDate || shipment.freeTimeDays <= 0) {
    return { deadlineDate: '', daysLeft: 999, urgency: 'NONE', label: 'Belum diset' };
  }
  const deadlineDate = addDaysIso(baseDate, shipment.freeTimeDays);
  const ref = new Date(`${(referenceIsoDate || getTodayIso()).slice(0, 10)}T00:00:00`);
  const end = new Date(`${deadlineDate}T00:00:00`);
  const daysLeft = Math.round((end.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24));

  if (daysLeft < 0) {
    return {
      deadlineDate,
      daysLeft,
      urgency: 'OVERDUE',
      label: `Lewat ${Math.abs(daysLeft)} hr`,
    };
  }
  if (daysLeft === 0) {
    return { deadlineDate, daysLeft, urgency: 'CRITICAL', label: 'Hari ini' };
  }
  if (daysLeft <= 2) {
    return { deadlineDate, daysLeft, urgency: 'CRITICAL', label: `Sisa ${daysLeft} hr` };
  }
  if (daysLeft <= 5) {
    return { deadlineDate, daysLeft, urgency: 'WARNING', label: `Sisa ${daysLeft} hr` };
  }
  return { deadlineDate, daysLeft, urgency: 'SAFE', label: `Sisa ${daysLeft} hr` };
}

export function getChecklistProgress(shipment: Shipment): {
  done: number;
  total: number;
  pct: number;
  missingRequired: number;
} {
  const activeItems = shipment.checklist.filter((c) => {
    const isToggleableInactive =
      !c.required && (c.id === 'doc-LS' || c.id === 'doc-LARTAS_DI' || /lartas\s*di/i.test(c.label));
    return !isToggleableInactive;
  });
  const total = activeItems.length;
  if (total === 0) return { done: 0, total: 0, pct: 0, missingRequired: 0 };
  const done = activeItems.filter((c) => c.checked).length;
  const missingRequired = activeItems.filter((c) => c.required && !c.checked).length;
  return {
    done,
    total,
    pct: Math.round((done / total) * 100),
    missingRequired,
  };
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildShipmentsCsv(shipments: Shipment[]): string {
  const headers = [
    'Kode Project',
    'Nama Project',
    'Arah',
    'Jenis Dok',
    'No. Aju',
    'Nopen',
    'Tgl Nopen',
    'No. B/L / AWB',
    'No. Kontainer',
    'Ukuran',
    'Importir / Eksportir',
    'Supplier / Buyer',
    'POL',
    'POD',
    'Incoterm',
    'Komoditas',
    'HS Code',
    'Mata Uang',
    'Nilai CIF',
    'Est. Pungutan (IDR)',
    'Kode Billing',
    'Status Billing',
    'Jalur',
    'Status',
    'ETA',
    'Free Time (hari)',
    'SPPB / NPE',
    'Target Closing',
    'Tgl Closing',
    'PIC',
    'Catatan',
  ];

  const rows = shipments.map((s) =>
    [
      s.projectCode,
      s.projectName,
      s.direction === 'import' ? 'IMPOR' : 'EKSPOR',
      s.docType,
      `'${s.noAju}`,
      s.nopen,
      s.nopenDate,
      s.blAwb,
      s.containerNo,
      s.containerSize,
      s.importerName,
      s.counterpartyName,
      s.pol,
      s.pod,
      s.incoterm,
      s.commodity,
      `'${s.hsCode}`,
      s.currency,
      s.cifValue,
      s.estimatedDutyIdr,
      `'${s.billingCode}`,
      s.billingPaid ? 'LUNAS' : 'BELUM BAYAR',
      s.lane,
      s.status,
      s.eta,
      s.freeTimeDays,
      s.sppbNpeDate,
      s.targetClosingDate,
      s.closedAt,
      s.pic,
      s.notes,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  // Prefix UTF-8 BOM so Microsoft Excel reads Indonesian characters cleanly
  return `\uFEFF${headers.map(escapeCsvCell).join(',')}\n${rows.join('\n')}`;
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  }
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

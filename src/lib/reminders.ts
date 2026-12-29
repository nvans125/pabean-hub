import type { Shipment } from '../types/exim';
import { detectCompanyCode, hasCheckedInvoiceInterchange, isBc25Active, isShipmentComplete } from './companyRules';
import { daysDiffFromToday, formatDateId, getChecklistProgress } from './format';

export type ReminderSeverity = 'danger' | 'warning' | 'info';

export interface DocIncompleteReminder {
  shipment: Shipment;
  severity: ReminderSeverity;
  missingCount: number;
  missingLabels: string[];
  message: string;
}

export interface ClosingReminder {
  shipment: Shipment;
  severity: ReminderSeverity;
  kind: 'CLOSED_INCOMPLETE' | 'CLOSING_DOCS_MISSING' | 'OVERDUE_CLOSING' | 'DUE_SOON_CLOSING' | 'BC25_PENDING';
  daysLeft: number | null;
  message: string;
}

export interface EtaReminder {
  shipment: Shipment;
  severity: ReminderSeverity;
  daysLeft: number;
  label: string;
  missingCount: number;
  message: string;
}

export interface ReminderSummary {
  docIncomplete: DocIncompleteReminder[];
  closingAlerts: ClosingReminder[];
  etaAlerts: EtaReminder[];
  totalCount: number;
  criticalCount: number;
}

export function buildReminders(shipments: Shipment[], etaDaysWindow = 7): ReminderSummary {
  const docIncomplete: DocIncompleteReminder[] = [];
  const closingAlerts: ClosingReminder[] = [];
  const etaAlerts: EtaReminder[] = [];

  for (const s of shipments) {
    const isBc25Doc = s.docType === 'BC 2.5';
    const isClosed = isShipmentComplete(s);
    const prog = getChecklistProgress(s);
    const missingLabels = s.checklist
      .filter((c) => c.required && !c.checked)
      .map((c) => c.label);
    const missingCount = prog.missingRequired;

    // 1. Dokumen belum lengkap (project aktif)
    if (!isClosed && missingCount > 0) {
      docIncomplete.push({
        shipment: s,
        severity:
          s.status === 'SUBMITTED' || s.status === 'BILLING' || s.status === 'INSPECTION' || s.status === 'RELEASED'
            ? 'danger'
            : 'warning',
        missingCount,
        missingLabels,
        message: `${missingCount} dokumen wajib belum lengkap: ${missingLabels.join(', ')}`,
      });
    }

    // 2. Belum closing / kurang dokumen saat closing (BC 2.5 cukup sampai SPPB)
    if (isClosed && !isBc25Doc && missingCount > 0) {
      closingAlerts.push({
        shipment: s,
        severity: 'danger',
        kind: 'CLOSED_INCOMPLETE',
        daysLeft: null,
        message: `Sudah berstatus Closing tetapi masih kurang ${missingCount} dokumen wajib (${missingLabels.join(', ')}).`,
      });
    } else if (!isClosed) {
      const targetDays = s.targetClosingDate ? daysDiffFromToday(s.targetClosingDate) : null;
      const co = detectCompanyCode(s);
      const lsItem = s.checklist.find((c) => c.id === 'doc-LS' || /\bLS\b/i.test(c.label));
      const aaBc25Pending = co === 'AA' && isBc25Active(s) && !lsItem?.checked;
      const missingInterchange = s.docType === 'BC 2.3' && !hasCheckedInvoiceInterchange(s.checklist);

      if (s.status === 'RELEASED' && (missingCount > 0 || missingInterchange)) {
        closingAlerts.push({
          shipment: s,
          severity: 'danger',
          kind: 'CLOSING_DOCS_MISSING',
          daysLeft: targetDays,
          message: missingInterchange
            ? 'Tidak bisa Closing: INVOICE INTERCHANGE belum ada / belum dicentang.'
            : `Siap Closing (SPPB/Keluar), namun masih kurang ${missingCount} dokumen wajib: ${missingLabels.join(', ')}`,
        });
      } else if (targetDays !== null && targetDays < 0) {
        closingAlerts.push({
          shipment: s,
          severity: 'danger',
          kind: 'OVERDUE_CLOSING',
          daysLeft: targetDays,
          message: `Melewati ${isBc25Doc ? 'target SPPB' : 'target closing'} ${Math.abs(targetDays)} hari lalu (${formatDateId(s.targetClosingDate)}).${
            missingCount > 0 ? ` Kurang ${missingCount} dok.` : ''
          }${missingInterchange ? ' • INVOICE INTERCHANGE wajib belum ada.' : ''}`,
        });
      } else if (targetDays !== null && targetDays <= 2) {
        closingAlerts.push({
          shipment: s,
          severity: 'warning',
          kind: 'DUE_SOON_CLOSING',
          daysLeft: targetDays,
          message: `${
            targetDays === 0
              ? isBc25Doc ? 'Target SPPB HARI INI' : 'Target closing HARI INI'
              : `${isBc25Doc ? 'Target SPPB' : 'Target closing'} H-${targetDays}`
          } (${formatDateId(s.targetClosingDate)}).${missingCount > 0 ? ` Kurang ${missingCount} dok.` : ''}${
            missingInterchange ? ' • INVOICE INTERCHANGE wajib belum ada.' : ''
          }`,
        });
      } else if (aaBc25Pending && s.status === 'RELEASED') {
        closingAlerts.push({
          shipment: s,
          severity: 'warning',
          kind: 'BC25_PENDING',
          daysLeft: targetDays,
          message: 'Lanjutan BC 2.5 aktif namun dokumen LS belum dicentang sebelum closing.',
        });
      }
    }

    // 3. Reminder ETA / Kapal Datang
    if (!isClosed && s.eta && !s.dischargeDate) {
      const etaDays = daysDiffFromToday(s.eta);
      if (etaDays !== null && etaDays <= etaDaysWindow) {
        let severity: ReminderSeverity = 'info';
        let label = `ETA H-${etaDays}`;
        if (etaDays < 0) {
          severity = 'danger';
          label = `ETA lewat ${Math.abs(etaDays)} hr`;
        } else if (etaDays === 0) {
          severity = 'danger';
          label = 'Kapal tiba HARI INI';
        } else if (etaDays <= 2) {
          severity = 'warning';
          label = `ETA H-${etaDays}`;
        }
        etaAlerts.push({
          shipment: s,
          severity,
          daysLeft: etaDays,
          label,
          missingCount,
          message: `${label} (${formatDateId(s.eta)})${s.vesselFlight ? ` — ${s.vesselFlight}` : ''}${
            missingCount > 0 ? ` • ${missingCount} dok wajib belum siap!` : ' • Dokumen siap'
          }`,
        });
      }
    }
  }

  etaAlerts.sort((a, b) => a.daysLeft - b.daysLeft);
  closingAlerts.sort((a, b) => (a.severity === 'danger' ? 0 : 1) - (b.severity === 'danger' ? 0 : 1));
  docIncomplete.sort((a, b) => b.missingCount - a.missingCount);

  return {
    docIncomplete,
    closingAlerts,
    etaAlerts,
    totalCount: docIncomplete.length + closingAlerts.length + etaAlerts.length,
    criticalCount: [...docIncomplete, ...closingAlerts, ...etaAlerts].filter((r) => r.severity === 'danger').length,
  };
}

import { AlertTriangle, FileX2, Flag, Ship } from 'lucide-react';
import type { Shipment } from '../types/exim';
import type { ReminderSummary } from '../lib/reminders';
import { getDisplayDocType } from '../lib/companyRules';

interface RemindersViewProps {
  reminders: ReminderSummary;
  etaWindowDays: number;
  onOpenProject: (shipment: Shipment) => void;
}

export function RemindersView({ reminders, etaWindowDays, onOpenProject }: RemindersViewProps) {
  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Pusat Reminder Impor</h1>
          <p className="page-subtitle">
            Otomatis mendeteksi kekurangan dokumen, keterlambatan / kekurangan closing, dan ETA kapal datang ({etaWindowDays} hari).
          </p>
        </div>
        <span className={`badge ${reminders.criticalCount > 0 ? 'badge-red' : 'badge-teal'}`}>
          {reminders.totalCount} total ({reminders.criticalCount} kritis)
        </span>
      </div>

      {/* 1. ETA / Kapal Datang */}
      <section className="surface">
        <div className="surface-header">
          <h2 className="surface-title row-gap">
            <Ship size={16} color="#0284c7" aria-hidden="true" />
            <span>Reminder ETA / Kapal Datang</span>
            <span className="badge badge-blue">{reminders.etaAlerts.length}</span>
          </h2>
        </div>
        {reminders.etaAlerts.length === 0 ? (
          <div style={{ padding: 20 }} className="text-secondary text-sm">
            Tidak ada kapal yang mendekati ETA dalam {etaWindowDays} hari ke depan.
          </div>
        ) : (
          <div className="stack-sm" style={{ padding: 14 }}>
            {reminders.etaAlerts.map((r) => (
              <div
                key={`eta-${r.shipment.id}`}
                className={`notice ${r.severity === 'danger' ? 'notice-red' : r.severity === 'warning' ? 'notice-amber' : 'notice-teal'}`}
                style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>
                    <span className="mono">{r.shipment.projectCode}</span> • {r.shipment.projectName}
                  </div>
                  <div className="text-xs" style={{ marginTop: 2 }}>
                    {r.shipment.importerName} ({getDisplayDocType(r.shipment)}) — {r.message}
                  </div>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => onOpenProject(r.shipment)}>
                  Buka Project
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. Belum Closing / Kurang Dokumen Saat Closing */}
      <section className="surface">
        <div className="surface-header">
          <h2 className="surface-title row-gap">
            <Flag size={16} color="#d92d20" aria-hidden="true" />
            <span>Reminder Belum Closing / Kurang Dokumen Saat Closing</span>
            <span className="badge badge-red">{reminders.closingAlerts.length}</span>
          </h2>
        </div>
        {reminders.closingAlerts.length === 0 ? (
          <div style={{ padding: 20 }} className="text-secondary text-sm">
            Semua project closing lengkap dan tepat waktu.
          </div>
        ) : (
          <div className="stack-sm" style={{ padding: 14 }}>
            {reminders.closingAlerts.map((r) => (
              <div
                key={`close-${r.shipment.id}`}
                className={`notice ${r.severity === 'danger' ? 'notice-red' : 'notice-amber'}`}
                style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>
                    <span className="mono">{r.shipment.projectCode}</span> • {r.shipment.projectName}
                  </div>
                  <div className="text-xs" style={{ marginTop: 2 }}>
                    {r.shipment.importerName} — {r.message}
                  </div>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => onOpenProject(r.shipment)}>
                  Tindak Lanjut
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Dokumen Belum Lengkap */}
      <section className="surface">
        <div className="surface-header">
          <h2 className="surface-title row-gap">
            <FileX2 size={16} color="#d97706" aria-hidden="true" />
            <span>Reminder Dokumen Belum Lengkap (Project Aktif)</span>
            <span className="badge badge-amber">{reminders.docIncomplete.length}</span>
          </h2>
        </div>
        {reminders.docIncomplete.length === 0 ? (
          <div style={{ padding: 20 }} className="text-secondary text-sm">
            Seluruh dokumen wajib pada project aktif sudah lengkap!
          </div>
        ) : (
          <div className="stack-sm" style={{ padding: 14 }}>
            {reminders.docIncomplete.map((r) => (
              <div
                key={`doc-${r.shipment.id}`}
                className={`notice ${r.severity === 'danger' ? 'notice-red' : 'notice-amber'}`}
                style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }} className="row-gap">
                    <AlertTriangle size={13} aria-hidden="true" />
                    <span className="mono">{r.shipment.projectCode}</span>
                    <span>• {r.shipment.projectName}</span>
                  </div>
                  <div className="text-xs" style={{ marginTop: 2 }}>
                    {r.shipment.importerName} ({getDisplayDocType(r.shipment)}) — {r.message}
                  </div>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => onOpenProject(r.shipment)}>
                  Lengkapi Dokumen
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

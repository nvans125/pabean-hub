import {
  ArrowRight,
  Bell,
  CheckCircle2,
  FileX2,
  Flag,
  RefreshCw,
  Ship,
} from 'lucide-react';
import type { CurrencyCode, NavTab, Shipment } from '../types/exim';
import { COMPANIES, detectCompanyCode, getDisplayDocType } from '../lib/companyRules';
import type { ReminderSummary } from '../lib/reminders';
import { formatNumber, getChecklistProgress } from '../lib/format';
import type { KursMetaState } from './RatesView';

interface OverviewViewProps {
  shipments: Shipment[];
  reminders: ReminderSummary;
  ndpbmRates: Record<CurrencyCode, number>;
  kursMeta: KursMetaState;
  onRefreshKurs: () => void;
  onOpenProject: (shipment: Shipment) => void;
  onOpenCompany: (companyCode: 'AA' | 'AMA' | 'SIM') => void;
  onNavigate: (tab: NavTab) => void;
}

export function OverviewView({
  shipments,
  reminders,
  ndpbmRates,
  kursMeta,
  onRefreshKurs,
  onOpenProject,
  onOpenCompany,
  onNavigate,
}: OverviewViewProps) {
  const activeCount = shipments.filter((s) => s.status !== 'DONE').length;
  const closedCount = shipments.length - activeCount;

  const priorityItems: { key: string; tag: string; tone: string; shipment: Shipment; msg: string }[] = [
    ...reminders.etaAlerts.slice(0, 3).map((r) => ({
      key: `eta-${r.shipment.id}`,
      tag: 'ETA KAPAL',
      tone: r.severity === 'danger' ? 'badge-red' : 'badge-blue',
      shipment: r.shipment,
      msg: r.message,
    })),
    ...reminders.closingAlerts.slice(0, 3).map((r) => ({
      key: `cls-${r.shipment.id}`,
      tag: 'CLOSING',
      tone: r.severity === 'danger' ? 'badge-red' : 'badge-amber',
      shipment: r.shipment,
      msg: r.message,
    })),
    ...reminders.docIncomplete.slice(0, 3).map((r) => ({
      key: `doc-${r.shipment.id}`,
      tag: 'KURANG DOK',
      tone: 'badge-amber',
      shipment: r.shipment,
      msg: r.message,
    })),
  ].slice(0, 6);

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Ringkasan Operasional Impor</h1>
          <p className="page-subtitle">
            Pantau project impor 3 perusahaan (AA, AMA, SIM), reminder dokumen &amp; ETA kapal, serta Kurs Pajak Kemenkeu live.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={kursMeta.loading}
            onClick={onRefreshKurs}
          >
            <RefreshCw size={15} aria-hidden="true" />
            {kursMeta.loading ? 'Sync Kurs...' : 'Update Kurs Pajak'}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate('reminders')}
          >
            <Bell size={15} aria-hidden="true" />
            Reminder ({reminders.totalCount})
          </button>
        </div>
      </div>

      {/* 3 Importer Company Cards */}
      <div className="grid-3">
        {COMPANIES.map((c) => {
          const list = shipments.filter((s) => detectCompanyCode(s) === c.code);
          const act = list.filter((s) => s.status !== 'DONE');
          const cls = list.length - act.length;
          const missing = act.filter((s) => getChecklistProgress(s).missingRequired > 0).length;
          return (
            <div
              key={c.code}
              className="kpi-card"
              style={{ borderTop: `3px solid ${c.accentColor}`, display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div>
                  <span className="badge badge-neutral mono">{c.code} • {c.displayDocType}</span>
                  <div style={{ fontWeight: 700, fontSize: 15, marginTop: 6 }}>{c.name}</div>
                </div>
                <span className="mono" style={{ fontSize: 22, fontWeight: 700 }}>{act.length}</span>
              </div>
              <div className="text-xs text-secondary" style={{ flex: 1 }}>{c.description}</div>
              <div className="row-gap" style={{ flexWrap: 'wrap' }}>
                <span className={`badge ${missing > 0 ? 'badge-amber' : 'badge-green'}`}>
                  {missing > 0 ? `${missing} kurang dok` : 'Dokumen aktif aman'}
                </span>
                <span className="badge badge-neutral">{cls} closing</span>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ width: '100%' }}
                onClick={() => onOpenCompany(c.code)}
              >
                Lihat Project {c.code}
              </button>
            </div>
          );
        })}
      </div>

      {/* 4 KPI Strip */}
      <div className="grid-4">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Dokumen Belum Lengkap</span>
            <FileX2 size={15} color="#d97706" aria-hidden="true" />
          </div>
          <div className="kpi-value" style={{ color: reminders.docIncomplete.length > 0 ? 'var(--amber-700)' : undefined }}>
            {reminders.docIncomplete.length}
          </div>
          <div className="kpi-meta">Project aktif kurang dok. wajib</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Reminder Closing</span>
            <Flag size={15} color="#d92d20" aria-hidden="true" />
          </div>
          <div className="kpi-value" style={{ color: reminders.closingAlerts.length > 0 ? 'var(--red-700)' : undefined }}>
            {reminders.closingAlerts.length}
          </div>
          <div className="kpi-meta">Belum closing / kurang dok. closing</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>ETA / Kapal Datang</span>
            <Ship size={15} color="#0284c7" aria-hidden="true" />
          </div>
          <div className="kpi-value">{reminders.etaAlerts.length}</div>
          <div className="kpi-meta">Dalam 7 hari ke depan</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Total Project</span>
            <CheckCircle2 size={15} color="#0d9488" aria-hidden="true" />
          </div>
          <div className="kpi-value">{shipments.length}</div>
          <div className="kpi-meta">{activeCount} aktif • {closedCount} closing</div>
        </div>
      </div>

      <div className="grid-overview">
        {/* Priority Reminders */}
        <section className="surface">
          <div className="surface-header">
            <h2 className="surface-title">Reminder Prioritas</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('reminders')}>
              Lihat semua <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
          {priorityItems.length === 0 ? (
            <div style={{ padding: 20 }} className="text-sm text-secondary">
              Semua project impor dalam kondisi aman &amp; dokumen lengkap.
            </div>
          ) : (
            <div className="stack-sm" style={{ padding: 14 }}>
              {priorityItems.map((it) => (
                <button
                  key={it.key}
                  type="button"
                  className="surface"
                  style={{
                    padding: '10px 12px',
                    textAlign: 'left',
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                  }}
                  onClick={() => onOpenProject(it.shipment)}
                >
                  <div style={{ minWidth: 0 }}>
                    <div className="row-gap" style={{ marginBottom: 2, flexWrap: 'wrap' }}>
                      <span className={`badge ${it.tone}`}>{it.tag}</span>
                      <span className="mono text-xs text-muted">{it.shipment.projectCode} • {getDisplayDocType(it.shipment)}</span>
                    </div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{it.shipment.projectName}</div>
                    <div className="text-xs text-secondary">{it.msg}</div>
                  </div>
                  <ArrowRight size={14} color="#64748b" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Live Kurs Pajak Card */}
        <section className="surface">
          <div className="surface-header">
            <h2 className="surface-title">Kurs Pajak Live</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('rates')}>
              Detail <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
          <div style={{ padding: 14 }} className="stack-sm">
            <div className="text-xs text-secondary">
              <div><strong>{kursMeta.kmkNumber || 'Kemenkeu NDPBM'}</strong></div>
              <div>{kursMeta.effectivePeriod || kursMeta.source}</div>
            </div>
            {(['USD', 'EUR', 'CNY', 'SGD', 'JPY', 'KRW'] as CurrencyCode[]).map((code) => (
              <div
                key={code}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '6px 0',
                  borderBottom: '1px solid var(--border-subtle)',
                  fontSize: 13,
                }}
              >
                <span className="mono font-medium">
                  {code} {code === 'JPY' ? '(1¥)' : ''}
                </span>
                <span className="mono">
                  Rp {formatNumber(ndpbmRates[code], ndpbmRates[code] < 200 ? 4 : 2)}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

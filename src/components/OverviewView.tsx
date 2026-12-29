import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  ClipboardCheck,
  Clock,
  FilePlus2,
  ShieldAlert,
} from 'lucide-react';
import type { NavTab, Shipment } from '../types/exim';
import {
  formatDateId,
  formatIdrCompact,
  getChecklistProgress,
  getFreeTimeStatus,
} from '../lib/format';
import { FreeTimeBadge, LaneBadge, StatusBadge } from './StatusBadge';

interface OverviewViewProps {
  shipments: Shipment[];
  onOpenShipment: (shipment: Shipment) => void;
  onNewShipment: () => void;
  onNavigate: (tab: NavTab) => void;
}

export function OverviewView({
  shipments,
  onOpenShipment,
  onNewShipment,
  onNavigate,
}: OverviewViewProps) {
  const activeShipments = shipments.filter((s) => s.status !== 'DONE');
  const activeImports = activeShipments.filter((s) => s.direction === 'import');
  const activeExports = activeShipments.filter((s) => s.direction === 'export');

  const unpaidBillingTotal = activeImports
    .filter((s) => !s.billingPaid)
    .reduce((sum, s) => sum + s.estimatedDutyIdr, 0);
  const unpaidCount = activeImports.filter((s) => !s.billingPaid && s.billingCode).length;

  const redLaneCount = activeShipments.filter((s) => s.lane === 'MERAH').length;
  const incompleteDocsCount = activeShipments.filter(
    (s) => getChecklistProgress(s).missingRequired > 0
  ).length;

  const freeTimeWatch = activeImports
    .map((s) => ({ shipment: s, ft: getFreeTimeStatus(s) }))
    .filter((entry) => entry.ft.urgency !== 'NONE')
    .sort((a, b) => a.ft.daysLeft - b.ft.daysLeft)
    .slice(0, 5);

  const criticalFreeTime = freeTimeWatch.filter(
    (e) => e.ft.urgency === 'OVERDUE' || e.ft.urgency === 'CRITICAL'
  ).length;

  const laneCounts = [
    { key: 'HIJAU', label: 'Hijau', count: shipments.filter((s) => s.lane === 'HIJAU').length, tone: 'green' },
    { key: 'KUNING', label: 'Kuning', count: shipments.filter((s) => s.lane === 'KUNING').length, tone: 'amber' },
    { key: 'MERAH', label: 'Merah', count: shipments.filter((s) => s.lane === 'MERAH').length, tone: 'red' },
    { key: 'MITA_AEO', label: 'MITA / AEO', count: shipments.filter((s) => s.lane === 'MITA_AEO').length, tone: 'blue' },
    { key: 'BELUM', label: 'Belum Tetap', count: shipments.filter((s) => s.lane === 'BELUM').length, tone: '' },
  ];
  const maxLaneTotal = Math.max(1, shipments.length);

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Ringkasan Operasional</h1>
          <p className="page-subtitle">
            Pantau status PIB/PEB aktif, batas free time demurrage, dan kewajiban billing kepabeanan.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onNavigate('projects')}
          >
            <ClipboardCheck size={15} aria-hidden="true" />
            Tracking Project
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onNavigate('calculator')}
          >
            <Calculator size={15} aria-hidden="true" />
            Hitung Bea Masuk
          </button>
          <button
            id="btn-overview-new-shipment"
            type="button"
            className="btn btn-primary"
            onClick={onNewShipment}
          >
            <FilePlus2 size={15} aria-hidden="true" />
            Tambah Shipment
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid-4">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Shipment Aktif</span>
            <span className="badge badge-teal">{activeImports.length} Imp / {activeExports.length} Eks</span>
          </div>
          <div className="kpi-value">{activeShipments.length}</div>
          <div className="kpi-meta">Dari total {shipments.length} dokumen tercatat</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Batas Free Time Kritis</span>
            <Clock size={15} color={criticalFreeTime > 0 ? '#d92d20' : '#64768c'} aria-hidden="true" />
          </div>
          <div className="kpi-value" style={{ color: criticalFreeTime > 0 ? 'var(--red-700)' : undefined }}>
            {criticalFreeTime}
          </div>
          <div className="kpi-meta">Sisa ≤ 2 hari atau lewat batas demurrage</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Est. Pungutan Belum Lunas</span>
            <AlertTriangle size={15} color={unpaidCount > 0 ? '#d97706' : '#64768c'} aria-hidden="true" />
          </div>
          <div className="kpi-value">{formatIdrCompact(unpaidBillingTotal)}</div>
          <div className="kpi-meta">
            {unpaidCount > 0 ? `${unpaidCount} kode billing menunggu bayar` : 'Tidak ada billing tertunda'}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Perlu Tindak Lanjut</span>
            <ShieldAlert size={15} color={redLaneCount > 0 ? '#d92d20' : '#64768c'} aria-hidden="true" />
          </div>
          <div className="kpi-value">{redLaneCount + incompleteDocsCount > 0 ? `${redLaneCount} Merah` : 'Aman'}</div>
          <div className="kpi-meta">{incompleteDocsCount} shipment masih kurang dokumen wajib</div>
        </div>
      </div>

      <div className="grid-overview">
        {/* Active Shipments Table */}
        <section className="surface">
          <div className="surface-header">
            <h2 className="surface-title">Shipment Aktif Terbaru</h2>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onNavigate('shipments')}
            >
              Lihat semua
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Importir &amp; Komoditas</th>
                  <th>Kontainer / B/L</th>
                  <th>Jalur &amp; Status</th>
                  <th className="num">Free Time</th>
                </tr>
              </thead>
              <tbody>
                {activeShipments.length === 0 ? (
                  <tr>
                    <td colSpan={4}>
                      <div className="empty-state">
                        <p className="text-sm">Belum ada shipment aktif. Tambahkan PIB atau PEB pertama Anda.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  activeShipments.slice(0, 6).map((s) => {
                    const ft = getFreeTimeStatus(s);
                    return (
                      <tr
                        key={s.id}
                        className="clickable-row"
                        onClick={() => onOpenShipment(s)}
                      >
                        <td style={{ maxWidth: 230 }}>
                          <div className="font-semibold truncate">{s.projectName || s.importerName}</div>
                          <div className="text-xs text-muted truncate">
                            {s.projectCode ? `${s.projectCode} • ` : ''}{s.docType} • {s.importerName}
                          </div>
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <div className="mono text-xs font-semibold">{s.containerNo || '—'}</div>
                          <div className="mono text-xs text-muted">{s.blAwb || '—'}</div>
                        </td>
                        <td>
                          <div className="stack-sm" style={{ gap: 4, alignItems: 'flex-start' }}>
                            <LaneBadge lane={s.lane} />
                            <StatusBadge status={s.status} />
                          </div>
                        </td>
                        <td className="num" style={{ whiteSpace: 'nowrap' }}>
                          <FreeTimeBadge freeTime={ft} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right rail: Watchlist + Jalur Distribution */}
        <div className="stack-md">
          <section className="surface">
            <div className="surface-header">
              <h2 className="surface-title">Pengawasan Free Time</h2>
              <span className="text-xs text-muted">{freeTimeWatch.length} impor</span>
            </div>
            {freeTimeWatch.length === 0 ? (
              <div className="empty-state" style={{ padding: '24px 18px' }}>
                <p className="text-sm">Tidak ada kontainer impor dengan hitungan free time aktif.</p>
              </div>
            ) : (
              <div>
                {freeTimeWatch.map(({ shipment, ft }) => (
                  <div
                    key={shipment.id}
                    className="watch-item"
                    onClick={() => onOpenShipment(shipment)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') onOpenShipment(shipment);
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div className="font-semibold text-sm truncate">{shipment.importerName}</div>
                      <div className="text-xs text-muted mono">{shipment.containerNo}</div>
                      <div className="text-xs text-muted">Batas {formatDateId(ft.deadlineDate)}</div>
                    </div>
                    <FreeTimeBadge freeTime={ft} />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="surface surface-pad stack-sm">
            <div className="row-between">
              <h2 className="surface-title">Distribusi Jalur</h2>
              <span className="text-xs text-muted">{shipments.length} dok</span>
            </div>
            <div className="stack-sm" style={{ marginTop: 4 }}>
              {laneCounts.map((item) => {
                const pct = Math.round((item.count / maxLaneTotal) * 100);
                return (
                  <div key={item.key}>
                    <div className="row-between text-xs" style={{ marginBottom: 4 }}>
                      <span className="font-medium text-secondary">{item.label}</span>
                      <span className="mono text-muted">
                        {item.count} ({pct}%)
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className={`progress-fill ${item.tone}`}
                        style={{
                          width: `${pct}%`,
                          backgroundColor: item.key === 'BELUM' ? 'var(--border-strong)' : undefined,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="divider-line" style={{ margin: '10px 0 6px' }} />
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ width: '100%' }}
              onClick={() => onNavigate('checklist')}
            >
              <ClipboardCheck size={14} aria-hidden="true" />
              Cek Kelengkapan ({incompleteDocsCount} kurang dok)
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}

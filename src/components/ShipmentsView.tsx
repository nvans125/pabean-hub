import { useMemo, useState } from 'react';
import { Download, FilePlus2, Search } from 'lucide-react';
import type { CustomsLane, Shipment } from '../types/exim';
import {
  buildShipmentsCsv,
  downloadTextFile,
  formatFx,
  formatIdrCompact,
  getChecklistProgress,
  getFreeTimeStatus,
  getTodayIso,
} from '../lib/format';
import { FreeTimeBadge, LaneBadge, StatusBadge } from './StatusBadge';

interface ShipmentsViewProps {
  shipments: Shipment[];
  onOpenShipment: (shipment: Shipment) => void;
  onNewShipment: () => void;
  onNotify: (msg: string) => void;
}

type FilterTab = 'all' | 'import' | 'export' | 'critical';

export function ShipmentsView({
  shipments,
  onOpenShipment,
  onNewShipment,
  onNotify,
}: ShipmentsViewProps) {
  const [tab, setTab] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');
  const [laneFilter, setLaneFilter] = useState<CustomsLane | 'ALL'>('ALL');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return shipments.filter((s) => {
      if (tab === 'import' && s.direction !== 'import') return false;
      if (tab === 'export' && s.direction !== 'export') return false;
      if (tab === 'critical') {
        const ft = getFreeTimeStatus(s);
        const isCritical =
          s.lane === 'MERAH' ||
          ft.urgency === 'CRITICAL' ||
          ft.urgency === 'OVERDUE' ||
          (s.billingCode && !s.billingPaid);
        if (!isCritical || s.status === 'DONE') return false;
      }
      if (laneFilter !== 'ALL' && s.lane !== laneFilter) return false;
      if (!q) return true;
      return [
        s.projectCode,
        s.projectName,
        s.noAju,
        s.nopen,
        s.blAwb,
        s.containerNo,
        s.importerName,
        s.counterpartyName,
        s.commodity,
        s.hsCode,
        s.pol,
        s.pod,
        s.pic,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [shipments, tab, laneFilter, query]);

  const handleExportCsv = () => {
    const csv = buildShipmentsCsv(filtered);
    downloadTextFile(`pabean-hub-shipments-${getTodayIso()}.csv`, csv, 'text/csv;charset=utf-8;');
    onNotify(`${filtered.length} shipment diekspor ke CSV (siap buka di Excel).`);
  };

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Shipment &amp; Tracking PIB / PEB</h1>
          <p className="page-subtitle">
            Kelola seluruh dokumen BC 2.0, BC 2.3, BC 1.6, dan PEB 3.0 lengkap dengan progres checklist dan kode billing.
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary" onClick={handleExportCsv}>
            <Download size={15} aria-hidden="true" />
            Ekspor CSV
          </button>
          <button id="btn-shipments-new" type="button" className="btn btn-primary" onClick={onNewShipment}>
            <FilePlus2 size={15} aria-hidden="true" />
            Tambah Shipment
          </button>
        </div>
      </div>

      <section className="surface">
        <div className="toolbar">
          <div className="tabs" role="tablist" aria-label="Filter arah shipment">
            {(
              [
                ['all', `Semua (${shipments.length})`],
                ['import', 'Impor'],
                ['export', 'Ekspor'],
                ['critical', 'Perlu Perhatian'],
              ] as [FilterTab, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className={`tab-btn ${tab === key ? 'active' : ''}`}
                onClick={() => setTab(key)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="row-gap" style={{ flex: 1, justifyContent: 'flex-end' }}>
            <div className="toolbar-search">
              <Search size={15} className="toolbar-search-icon" aria-hidden="true" />
              <input
                id="shipments-search-input"
                className="input input-sm"
                placeholder="Cari No. Aju, B/L, Kontainer, HS, Importir..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <select
              aria-label="Filter jalur kepabeanan"
              className="select select-sm"
              style={{ width: 'auto', minWidth: 145 }}
              value={laneFilter}
              onChange={(e) => setLaneFilter(e.target.value as CustomsLane | 'ALL')}
            >
              <option value="ALL">Semua Jalur</option>
              <option value="HIJAU">Jalur Hijau</option>
              <option value="KUNING">Jalur Kuning</option>
              <option value="MERAH">Jalur Merah</option>
              <option value="MITA_AEO">MITA / AEO</option>
              <option value="BELUM">Belum Tetap</option>
            </select>
          </div>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Dok / Importir</th>
                <th>Kontainer &amp; B/L</th>
                <th>Rute</th>
                <th className="num">CIF / Pungutan</th>
                <th>Dok</th>
                <th>Jalur &amp; Status</th>
                <th className="num">Free Time</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">
                      <p className="text-sm">Tidak ada shipment yang cocok dengan filter saat ini.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((s) => {
                  const ft = getFreeTimeStatus(s);
                  const prog = getChecklistProgress(s);
                  const polShort = s.pol.split(',')[0].trim();
                  const podShort = s.pod.split(',')[0].trim();
                  return (
                    <tr
                      key={s.id}
                      className="clickable-row"
                      onClick={() => onOpenShipment(s)}
                    >
                      <td style={{ maxWidth: 235 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2, minWidth: 0 }}>
                          <span
                            className="badge badge-slate"
                            style={{ fontSize: '0.65rem', padding: '1px 6px', flexShrink: 0 }}
                          >
                            {s.docType}
                          </span>
                          <span className="font-semibold truncate">{s.projectName || s.importerName}</span>
                        </div>
                        <div className="text-xs text-muted truncate">
                          {s.projectCode ? `${s.projectCode} • ` : ''}{s.importerName}
                        </div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <div className="mono text-xs font-semibold">
                          {s.containerNo || '—'} · <span className="text-muted">{s.containerSize}</span>
                        </div>
                        <div className="mono text-xs text-muted">{s.blAwb || '—'}</div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <div className="text-xs font-medium">{polShort}</div>
                        <div className="text-xs text-muted">→ {podShort}</div>
                      </td>
                      <td className="num" style={{ whiteSpace: 'nowrap' }}>
                        <div className="mono text-xs font-semibold">{formatFx(s.cifValue, s.currency)}</div>
                        <div className="mono text-xs text-muted">
                          {s.docType === 'BC 2.3'
                            ? s.estimatedDutyIdr > 0
                              ? `${formatIdrCompact(s.estimatedDutyIdr)} (tanpa billing)`
                              : 'Tanpa billing'
                            : s.estimatedDutyIdr > 0
                              ? `${formatIdrCompact(s.estimatedDutyIdr)}${s.billingPaid ? ' ✓' : ' (blm)'}`
                              : s.direction === 'export'
                                ? 'Ekspor'
                                : '—'}
                        </div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <span
                          className={`badge mono ${
                            prog.pct === 100 ? 'badge-green' : prog.missingRequired > 0 ? 'badge-amber' : 'badge-slate'
                          }`}
                        >
                          {prog.done}/{prog.total}
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <div className="stack-sm" style={{ gap: 4, alignItems: 'flex-start' }}>
                          <LaneBadge lane={s.lane} docType={s.docType} />
                          <StatusBadge status={s.status} docType={s.docType} />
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
    </div>
  );
}

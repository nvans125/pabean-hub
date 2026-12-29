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
        <section className="surface" style={{ overflow: 'hidden' }}>
          <div className="surface-header" style={{ padding: '14px 16px' }}>
            <div className="row-gap" style={{ gap: 8 }}>
              <h2 className="surface-title">Kurs Pajak Live</h2>
              <span className="badge badge-green" style={{ padding: '1px 7px', fontSize: '0.67rem' }}>
                <span className="kurs-live-dot" aria-hidden="true" />
                LIVE
              </span>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('rates')}>
              Detail <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>

          <div style={{ padding: '14px 16px' }} className="stack-sm">
            {(() => {
              const rateMap = new Map(kursMeta.allRates.map((r) => [r.code, r]));
              const currencyLabels: Record<CurrencyCode, string> = {
                USD: 'Dolar AS',
                EUR: 'Euro',
                CNY: 'Yuan Tiongkok',
                SGD: 'Dolar Singapura',
                JPY: 'Yen Jepang (per 1¥)',
                KRW: 'Won Korea',
                IDR: 'Rupiah',
              };
              const usdRow = rateMap.get('USD');
              const usdChg = usdRow ? usdRow.changeIdr * usdRow.unit : 0;

              return (
                <>
                  <div className="kurs-meta-box">
                    <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {kursMeta.kmkNumber || 'Kemenkeu NDPBM'}
                    </div>
                    <div className="text-xs text-muted">
                      {kursMeta.effectivePeriod || kursMeta.source}
                    </div>
                  </div>

                  {/* USD Spotlight */}
                  <div className="kurs-spotlight">
                    <div style={{ minWidth: 0 }}>
                      <div className="kurs-spotlight-label">
                        <span className="kurs-spotlight-code">USD</span>
                        <span>Dolar AS (Acuan Utama)</span>
                      </div>
                      <div className="kurs-spotlight-value">
                        Rp {formatNumber(ndpbmRates.USD, ndpbmRates.USD % 1 === 0 ? 0 : 2)}
                      </div>
                    </div>
                    <span
                      className={`delta-pill ${
                        usdChg > 0 ? 'dark-up' : usdChg < 0 ? 'dark-down' : 'dark-flat'
                      }`}
                    >
                      {usdChg > 0
                        ? `▲ +${formatNumber(usdChg, 0)}`
                        : usdChg < 0
                          ? `▼ ${formatNumber(usdChg, 0)}`
                          : 'Tetap'}
                    </span>
                  </div>

                  {/* Other Key Currencies */}
                  <div className="kurs-live-list">
                    {(['EUR', 'CNY', 'SGD', 'JPY', 'KRW'] as CurrencyCode[]).map((code) => {
                      const row = rateMap.get(code);
                      const chg = row ? row.changeIdr * row.unit : 0;
                      const val = ndpbmRates[code];
                      return (
                        <div key={code} className="kurs-live-row">
                          <div className="row-gap" style={{ gap: 10, minWidth: 0, flexWrap: 'nowrap' }}>
                            <span className="currency-chip primary">{code}</span>
                            <div style={{ minWidth: 0 }}>
                              <div className="text-xs font-semibold truncate">{currencyLabels[code]}</div>
                              {code === 'JPY' && (
                                <div className="text-xs text-muted mono" style={{ fontSize: 10 }}>
                                  100¥ = Rp {formatNumber(val * 100, 2)}
                                </div>
                              )}
                            </div>
                          </div>
                          <div style={{ textAlign: 'right', flexShrink: 0 }}>
                            <div className="mono text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                              Rp {formatNumber(val, val < 200 ? 4 : 2)}
                            </div>
                            {chg !== 0 ? (
                              <div
                                className="mono"
                                style={{
                                  fontSize: 10,
                                  fontWeight: 600,
                                  color: chg > 0 ? 'var(--red-700)' : 'var(--green-700)',
                                }}
                              >
                                {chg > 0 ? `▲ +${formatNumber(chg, 2)}` : `▼ ${formatNumber(chg, 2)}`}
                              </div>
                            ) : (
                              <div className="text-xs text-muted" style={{ fontSize: 10 }}>—</div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </div>

          <div className="kurs-footer">
            <span className="text-xs text-muted">
              {kursMeta.fetchedAt
                ? `Sync ${new Date(kursMeta.fetchedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`
                : 'Auto-sync Kemenkeu'}
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ height: 26, padding: '0 8px' }}
              disabled={kursMeta.loading}
              onClick={onRefreshKurs}
            >
              <RefreshCw size={12} className={kursMeta.loading ? 'spin' : undefined} aria-hidden="true" />
              {kursMeta.loading ? 'Sync...' : 'Perbarui'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

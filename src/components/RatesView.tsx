import { RefreshCw } from 'lucide-react';
import type { CurrencyCode } from '../types/exim';
import { formatNumber } from '../lib/format';

export interface KursApiRow {
  code: string;
  name: string;
  rateRaw: number;
  unit: number;
  rateIdr: number;
  changeIdr: number;
}

export interface KursMetaState {
  source: string;
  kmkNumber: string;
  effectivePeriod: string;
  fetchedAt: string;
  loading: boolean;
  error: string | null;
  allRates: KursApiRow[];
}

interface RatesViewProps {
  ndpbmRates: Record<CurrencyCode, number>;
  kursMeta: KursMetaState;
  onRefreshKurs: () => void;
}

export function RatesView({ ndpbmRates, kursMeta, onRefreshKurs }: RatesViewProps) {
  const rows: KursApiRow[] =
    kursMeta.allRates.length > 0
      ? kursMeta.allRates
      : (['USD', 'EUR', 'CNY', 'SGD', 'JPY', 'KRW', 'IDR'] as CurrencyCode[]).map((code) => ({
          code,
          name: code,
          rateRaw: code === 'JPY' ? ndpbmRates[code] * 100 : ndpbmRates[code],
          unit: code === 'JPY' ? 100 : 1,
          rateIdr: ndpbmRates[code],
          changeIdr: 0,
        }));

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Kurs Pajak (NDPBM) Kemenkeu</h1>
          <p className="page-subtitle">
            Otomatis sinkron dari situs resmi{' '}
            <a
              href="https://fiskal.kemenkeu.go.id/informasi-publik/kurs-pajak"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--teal-700)', textDecoration: 'underline' }}
            >
              <code>fiskal.kemenkeu.go.id/informasi-publik/kurs-pajak</code>
            </a>
            . Auto-cek tiap 30 menit dan saat tab dibuka kembali.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={kursMeta.loading}
          onClick={onRefreshKurs}
        >
          <RefreshCw size={15} aria-hidden="true" />
          {kursMeta.loading ? 'Memperbarui...' : 'Update Kurs Sekarang'}
        </button>
      </div>

      {kursMeta.error && (
        <div className="notice notice-amber" role="alert">
          <span className="text-xs">Sinkronisasi live tertunda: {kursMeta.error}. Menampilkan kurs tersimpan terakhir.</span>
        </div>
      )}

      <div className="grid-3">
        <div className="kpi-card">
          <div className="kpi-label">Dasar KMK</div>
          <div style={{ fontWeight: 700, fontSize: 15, marginTop: 4 }}>{kursMeta.kmkNumber || 'Data Awal'}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Tanggal Berlaku</div>
          <div style={{ fontWeight: 700, fontSize: 15, marginTop: 4 }}>{kursMeta.effectivePeriod || '—'}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Sumber &amp; Pembaruan</div>
          <div style={{ fontWeight: 600, fontSize: 13, marginTop: 4 }}>{kursMeta.source || 'Kemenkeu'}</div>
          <div className="text-xs text-muted mono">
            {kursMeta.fetchedAt ? new Date(kursMeta.fetchedAt).toLocaleString('id-ID') : 'Belum disinkronkan'}
          </div>
        </div>
      </div>

      <section className="surface">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Kode</th>
                <th>Mata Uang</th>
                <th style={{ textAlign: 'right' }}>Nilai Resmi KMK</th>
                <th style={{ textAlign: 'right' }}>Per 1 Unit (IDR)</th>
                <th style={{ textAlign: 'right' }}>Perubahan</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const chg = r.changeIdr * r.unit;
                return (
                  <tr key={r.code}>
                    <td className="mono font-medium">{r.code}</td>
                    <td>
                      {r.name}{' '}
                      {r.unit === 100 && <span className="badge badge-neutral">per 100 JPY</span>}
                    </td>
                    <td className="mono" style={{ textAlign: 'right' }}>
                      Rp {formatNumber(r.rateRaw, 2)}
                    </td>
                    <td className="mono font-medium" style={{ textAlign: 'right' }}>
                      Rp {formatNumber(r.rateIdr, r.rateIdr < 200 ? 4 : 2)}
                    </td>
                    <td
                      className="mono"
                      style={{
                        textAlign: 'right',
                        color: chg > 0 ? 'var(--red-700)' : chg < 0 ? 'var(--green-700)' : 'var(--text-muted)',
                      }}
                    >
                      {chg === 0 ? '—' : `${chg > 0 ? '+' : ''}${formatNumber(chg, 2)}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

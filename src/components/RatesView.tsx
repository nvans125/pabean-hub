import { useMemo, useState } from 'react';
import {
  Calendar,
  ExternalLink,
  FileText,
  Minus,
  RefreshCw,
  Search,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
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

type RateFilter = 'all' | 'major' | 'up' | 'down';

const MAJOR_CODES: CurrencyCode[] = ['USD', 'EUR', 'CNY', 'SGD', 'JPY', 'KRW'];

const MAJOR_LABELS: Record<CurrencyCode, string> = {
  USD: 'Dolar Amerika Serikat',
  EUR: 'Euro Eropa',
  CNY: 'Yuan Tiongkok',
  SGD: 'Dolar Singapura',
  JPY: 'Yen Jepang',
  KRW: 'Won Korea Selatan',
  IDR: 'Rupiah Indonesia',
};

function cleanCurrencyName(name: string, code: string): string {
  const withoutCode = name.replace(new RegExp(`\\s*\\(${code}\\)\\s*$`, 'i'), '').trim();
  const deduped = withoutCode.replace(/\b([A-Za-z]+)\s+\1\b/gi, '$1').trim();
  return deduped || code;
}

export function RatesView({ ndpbmRates, kursMeta, onRefreshKurs }: RatesViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<RateFilter>('all');

  const rows: KursApiRow[] = useMemo(
    () =>
      kursMeta.allRates.length > 0
        ? kursMeta.allRates.map((r) => ({ ...r, name: cleanCurrencyName(r.name, r.code) }))
        : (['USD', 'EUR', 'CNY', 'SGD', 'JPY', 'KRW', 'IDR'] as CurrencyCode[]).map((code) => ({
            code,
            name: MAJOR_LABELS[code] || code,
            rateRaw: code === 'JPY' ? ndpbmRates[code] * 100 : ndpbmRates[code],
            unit: code === 'JPY' ? 100 : 1,
            rateIdr: ndpbmRates[code],
            changeIdr: 0,
          })),
    [kursMeta.allRates, ndpbmRates]
  );

  const rowByCode = useMemo(() => new Map(rows.map((r) => [r.code, r])), [rows]);

  const counts = useMemo(() => {
    let up = 0;
    let down = 0;
    let major = 0;
    for (const r of rows) {
      if (MAJOR_CODES.includes(r.code as CurrencyCode)) major++;
      const chg = r.changeIdr * r.unit;
      if (chg > 0) up++;
      else if (chg < 0) down++;
    }
    return { all: rows.length, major, up, down };
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const chg = r.changeIdr * r.unit;
      if (filter === 'major' && !MAJOR_CODES.includes(r.code as CurrencyCode)) return false;
      if (filter === 'up' && chg <= 0) return false;
      if (filter === 'down' && chg >= 0) return false;
      if (!q) return true;
      return r.code.toLowerCase().includes(q) || r.name.toLowerCase().includes(q);
    });
  }, [rows, search, filter]);

  const renderDeltaPill = (chg: number, dark = false) => {
    if (chg > 0) {
      return (
        <span className={`delta-pill ${dark ? 'dark-up' : 'up'}`}>
          <TrendingUp size={11} aria-hidden="true" />+{formatNumber(chg, 2)}
        </span>
      );
    }
    if (chg < 0) {
      return (
        <span className={`delta-pill ${dark ? 'dark-down' : 'down'}`}>
          <TrendingDown size={11} aria-hidden="true" />
          {formatNumber(chg, 2)}
        </span>
      );
    }
    return (
      <span className={`delta-pill ${dark ? 'dark-flat' : 'flat'}`}>
        <Minus size={11} aria-hidden="true" />
        Tetap
      </span>
    );
  };

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <div className="row-gap" style={{ marginBottom: 4 }}>
            <h1 className="page-title">Kurs Pajak (NDPBM) Kemenkeu</h1>
            <span className="badge badge-green">
              <span className="kurs-live-dot" aria-hidden="true" />
              Auto-Sync Live
            </span>
          </div>
          <p className="page-subtitle">
            Otomatis sinkron dari situs resmi{' '}
            <a
              href="https://fiskal.kemenkeu.go.id/informasi-publik/kurs-pajak"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--teal-700)', textDecoration: 'underline', display: 'inline-flex', alignItems: 'center', gap: 3 }}
            >
              <code>fiskal.kemenkeu.go.id/informasi-publik/kurs-pajak</code>
              <ExternalLink size={12} aria-hidden="true" />
            </a>
            . Auto-cek tiap 30 menit &amp; saat tab dibuka kembali.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={kursMeta.loading}
          onClick={onRefreshKurs}
        >
          <RefreshCw size={15} className={kursMeta.loading ? 'spin' : undefined} aria-hidden="true" />
          {kursMeta.loading ? 'Memperbarui...' : 'Update Kurs Sekarang'}
        </button>
      </div>

      {kursMeta.error && (
        <div className="notice notice-amber" role="alert">
          <span className="text-xs">
            Sinkronisasi live tertunda: {kursMeta.error}. Menampilkan kurs tersimpan terakhir.
          </span>
        </div>
      )}

      {/* Metadata Strip */}
      <div className="rates-meta-grid">
        <div className="rates-meta-card">
          <div className="rates-meta-icon" aria-hidden="true">
            <FileText size={16} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="text-xs text-muted">Dasar Hukum (KMK)</div>
            <div style={{ fontWeight: 700, fontSize: 14, marginTop: 2 }}>
              {kursMeta.kmkNumber || 'Data Awal'}
            </div>
          </div>
        </div>
        <div className="rates-meta-card">
          <div className="rates-meta-icon" aria-hidden="true">
            <Calendar size={16} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="text-xs text-muted">Periode Berlaku</div>
            <div style={{ fontWeight: 700, fontSize: 14, marginTop: 2 }}>
              {kursMeta.effectivePeriod || '—'}
            </div>
          </div>
        </div>
        <div className="rates-meta-card">
          <div className="rates-meta-icon" aria-hidden="true">
            <RefreshCw size={16} className={kursMeta.loading ? 'spin' : undefined} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="text-xs text-muted">Sinkronisasi Terakhir</div>
            <div className="mono font-semibold" style={{ fontSize: 13, marginTop: 2 }}>
              {kursMeta.fetchedAt
                ? new Date(kursMeta.fetchedAt).toLocaleString('id-ID')
                : 'Belum disinkronkan'}
            </div>
            <div className="text-xs text-muted truncate">{kursMeta.source || 'Kemenkeu'}</div>
          </div>
        </div>
      </div>

      {/* 6 Major Currency Cards */}
      <div>
        <div className="row-between" style={{ marginBottom: 10 }}>
          <h2 className="surface-title" style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Mata Uang Utama Impor
          </h2>
          <span className="text-xs text-muted">Dipakai otomatis di Kalkulator Bea Masuk</span>
        </div>
        <div className="rates-major-grid">
          {MAJOR_CODES.map((code) => {
            const r = rowByCode.get(code);
            const rateIdr = r?.rateIdr ?? ndpbmRates[code];
            const rateRaw = r?.rateRaw ?? (code === 'JPY' ? rateIdr * 100 : rateIdr);
            const unit = r?.unit ?? (code === 'JPY' ? 100 : 1);
            const chg = r ? r.changeIdr * unit : 0;
            const featured = code === 'USD';

            return (
              <div key={code} className={`rate-major-card ${featured ? 'featured' : ''}`}>
                <div className="row-between" style={{ alignItems: 'center' }}>
                  <div className="row-gap" style={{ gap: 8 }}>
                    <span className={featured ? 'kurs-spotlight-code' : 'currency-chip primary'}>
                      {code}
                    </span>
                    <span
                      className="text-xs font-medium"
                      style={{ color: featured ? 'rgba(226, 232, 240, 0.85)' : 'var(--text-secondary)' }}
                    >
                      {r?.name || MAJOR_LABELS[code]}
                    </span>
                  </div>
                  {renderDeltaPill(chg, featured)}
                </div>

                <div>
                  <div
                    className="mono"
                    style={{
                      fontSize: '1.35rem',
                      fontWeight: 700,
                      letterSpacing: '-0.025em',
                      color: featured ? '#ffffff' : 'var(--text-primary)',
                    }}
                  >
                    Rp {formatNumber(rateIdr, rateIdr < 200 ? 4 : 2)}
                  </div>
                  <div
                    className="text-xs"
                    style={{
                      marginTop: 2,
                      color: featured ? 'rgba(203, 213, 225, 0.78)' : 'var(--text-muted)',
                    }}
                  >
                    {unit === 100 ? (
                      <>
                        Per 1 JPY • Nilai resmi KMK:{' '}
                        <span className="mono">Rp {formatNumber(rateRaw, 2)}</span> / 100 JPY
                      </>
                    ) : (
                      'Per 1 unit mata uang (NDPBM)'
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Full Currency Table with Search & Filter */}
      <section className="surface" style={{ overflow: 'hidden' }}>
        <div className="toolbar">
          <div className="toolbar-search">
            <Search size={15} className="toolbar-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="input input-sm"
              placeholder="Cari kode / mata uang (USD, JPY)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="tabs" role="tablist" aria-label="Filter mata uang">
            {(
              [
                ['all', `Semua (${counts.all})`],
                ['major', `Utama (${counts.major})`],
                ['up', `Naik (${counts.up})`],
                ['down', `Turun (${counts.down})`],
              ] as [RateFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={filter === key}
                className={`tab-btn ${filter === key ? 'active' : ''}`}
                onClick={() => setFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="table-wrap" style={{ maxHeight: 560, overflowY: 'auto' }}>
          <table className="table rates-table">
            <thead>
              <tr>
                <th style={{ width: 92 }}>Kode</th>
                <th>Mata Uang</th>
                <th className="num">Nilai Resmi KMK</th>
                <th className="num">Per 1 Unit (IDR)</th>
                <th className="num" style={{ width: 150 }}>Perubahan</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: 28 }} className="text-sm text-muted">
                    Tidak ada mata uang yang cocok dengan pencarian “{search}”.
                  </td>
                </tr>
              ) : (
                filteredRows.map((r) => {
                  const chg = r.changeIdr * r.unit;
                  const isMajor = MAJOR_CODES.includes(r.code as CurrencyCode);
                  return (
                    <tr key={r.code} className={isMajor ? 'is-major' : undefined}>
                      <td>
                        <span className="currency-chip">{r.code}</span>
                      </td>
                      <td>
                        <div className="row-gap" style={{ gap: 8 }}>
                          <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                            {r.name}
                          </span>
                          {isMajor && <span className="badge badge-teal" style={{ fontSize: '0.66rem', padding: '1px 6px' }}>Utama</span>}
                          {r.unit === 100 && <span className="badge badge-amber" style={{ fontSize: '0.66rem', padding: '1px 6px' }}>per 100 JPY</span>}
                        </div>
                      </td>
                      <td className="num mono text-secondary">
                        Rp {formatNumber(r.rateRaw, 2)}
                      </td>
                      <td className="num mono font-semibold" style={{ color: 'var(--text-primary)' }}>
                        Rp {formatNumber(r.rateIdr, r.rateIdr < 200 ? 4 : 2)}
                      </td>
                      <td className="num">
                        {renderDeltaPill(chg)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="kurs-footer">
          <span className="text-xs text-muted">
            Menampilkan <strong>{filteredRows.length}</strong> dari {rows.length} mata uang resmi KMK.
          </span>
          <span className="text-xs text-muted">
            Kenaikan (merah) menaikkan estimasi bea &amp; pajak impor.
          </span>
        </div>
      </section>
    </div>
  );
}

import { useRef, useState } from 'react';
import { Download, ExternalLink, RefreshCw, RotateCcw, Upload } from 'lucide-react';
import type { CurrencyCode, EximWorkspaceState } from '../types/exim';
import type { KursMetaState } from './RatesView';
import { buildShipmentsCsv, downloadTextFile, formatNumber, getTodayIso } from '../lib/format';

interface SettingsViewProps {
  state: EximWorkspaceState;
  kursMeta: KursMetaState;
  onRefreshKurs: () => void;
  onOpenRates: () => void;
  onImportState: (next: EximWorkspaceState) => Promise<boolean>;
  onResetSeed: () => Promise<boolean>;
  onNotify: (msg: string) => void;
}

const FX_KEYS: CurrencyCode[] = ['USD', 'EUR', 'CNY', 'JPY', 'SGD', 'KRW'];
const KEMENKEU_KURS_URL = 'https://fiskal.kemenkeu.go.id/informasi-publik/kurs-pajak';

export function SettingsView({
  state,
  kursMeta,
  onRefreshKurs,
  onOpenRates,
  onImportState,
  onResetSeed,
  onNotify,
}: SettingsViewProps) {
  const [isImporting, setIsImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleExportJson = () => {
    downloadTextFile(
      `pabean-hub-backup-${getTodayIso()}.json`,
      JSON.stringify(state, null, 2),
      'application/json'
    );
    onNotify('Backup JSON seluruh workspace berhasil diunduh.');
  };

  const handleExportCsv = () => {
    downloadTextFile(
      `pabean-hub-shipments-${getTodayIso()}.csv`,
      buildShipmentsCsv(state.shipments),
      'text/csv;charset=utf-8;'
    );
    onNotify('Data shipment diekspor ke CSV.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsImporting(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as EximWorkspaceState;
      if (!parsed || !Array.isArray(parsed.shipments)) {
        onNotify('Format file backup tidak valid.');
        return;
      }
      const ok = await onImportState(parsed);
      if (!ok) return;
      onNotify('Backup JSON berhasil dipulihkan. Kurs Pajak tetap mengikuti data otomatis Kemenkeu.');
    } catch {
      onNotify('Gagal membaca file backup JSON.');
    } finally {
      setIsImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Data &amp; Pengaturan</h1>
          <p className="page-subtitle">
            Status sinkronisasi otomatis Kurs Pajak Kemenkeu serta ekspor/impor backup data workspace.
          </p>
        </div>
      </div>

      <div className="grid-2">
        {/* Auto-synced Kurs Pajak (read-only) */}
        <section className="surface surface-pad stack-md">
          <div className="row-between" style={{ alignItems: 'flex-start', gap: 12 }}>
            <div>
              <h2 className="surface-title">Kurs Pajak (NDPBM) Otomatis</h2>
              <p className="text-xs text-muted" style={{ marginTop: 2 }}>
                Diperbarui otomatis dari Kemenkeu tanpa pengisian manual.
              </p>
            </div>
            <span className="badge badge-green">Auto-Sync</span>
          </div>

          <div className="notice notice-teal">
            <div className="text-xs stack-xs" style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <span>
                <strong>{kursMeta.kmkNumber || 'Menunggu sinkronisasi Kemenkeu'}</strong>
                {kursMeta.effectivePeriod ? ` • ${kursMeta.effectivePeriod}` : ''}
              </span>
              <span className="text-muted">
                Sumber:{' '}
                <a
                  href={KEMENKEU_KURS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: 'var(--teal-700)', textDecoration: 'underline', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                >
                  fiskal.kemenkeu.go.id/informasi-publik/kurs-pajak
                  <ExternalLink size={11} aria-hidden="true" />
                </a>
              </span>
              <span className="text-muted">
                Sinkron terakhir:{' '}
                <span className="mono">
                  {kursMeta.fetchedAt ? new Date(kursMeta.fetchedAt).toLocaleString('id-ID') : '—'}
                </span>
                {' '}(auto-cek tiap 30 menit &amp; saat tab aktif)
              </span>
            </div>
          </div>

          {kursMeta.error && (
            <div className="notice notice-amber" role="alert">
              <span className="text-xs">
                Sinkronisasi live tertunda: {kursMeta.error}. Menampilkan kurs tersimpan terakhir.
              </span>
            </div>
          )}

          <div className="form-grid-2">
            {FX_KEYS.map((cur) => (
              <div
                key={cur}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '8px 12px',
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-subtle, #f8fafc)',
                }}
              >
                <span className="text-xs font-medium text-muted">1 {cur}</span>
                <span className="mono text-sm font-medium">
                  Rp {formatNumber(state.ndpbmRates[cur], state.ndpbmRates[cur] < 200 ? 4 : 2)}
                </span>
              </div>
            ))}
          </div>

          <div className="row-gap">
            <button
              type="button"
              className="btn btn-primary"
              disabled={kursMeta.loading}
              onClick={onRefreshKurs}
            >
              <RefreshCw size={15} aria-hidden="true" />
              {kursMeta.loading ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onOpenRates}
            >
              Lihat Tabel Lengkap
            </button>
          </div>
        </section>

        {/* Backup & Storage */}
        <section className="surface surface-pad stack-md">
          <div>
            <h2 className="surface-title">Backup &amp; Ekspor Data</h2>
            <p className="text-xs text-muted" style={{ marginTop: 2 }}>
              Tersimpan otomatis pada akun Anda ({state.shipments.length} project).
            </p>
          </div>

          <div className="notice notice-teal">
            <span className="text-xs">
              Lakukan backup JSON secara berkala agar data project dan HS Code kustom tetap aman saat berpindah perangkat atau membersihkan browser.
            </span>
          </div>

          <div className="row-gap">
            <button type="button" className="btn btn-secondary" onClick={handleExportJson}>
              <Download size={15} />
              Unduh Backup JSON
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleExportCsv}>
              <Download size={15} />
              Ekspor Shipments CSV
            </button>
          </div>

          <div className="divider-line" style={{ margin: '4px 0' }} />

          <div className="row-gap">
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              style={{ display: 'none' }}
              onChange={handleImportFile}
            />
            <button
              type="button"
              className="btn btn-secondary"
              disabled={isImporting}
              onClick={() => fileRef.current?.click()}
            >
              <Upload size={15} />
              {isImporting ? 'Memulihkan...' : 'Pulihkan dari JSON'}
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={async () => {
                if (window.confirm('Reset seluruh data workspace ke data contoh bawaan?')) {
                  await onResetSeed();
                }
              }}
            >
              <RotateCcw size={15} />
              Reset Data Contoh
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

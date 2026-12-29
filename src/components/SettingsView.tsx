import { useRef, useState } from 'react';
import { Download, RotateCcw, Save, Upload } from 'lucide-react';
import type { CurrencyCode, EximWorkspaceState } from '../types/exim';
import { buildShipmentsCsv, downloadTextFile, getTodayIso } from '../lib/format';

interface SettingsViewProps {
  state: EximWorkspaceState;
  onUpdateNdpbm: (rates: Record<CurrencyCode, number>) => Promise<boolean>;
  onImportState: (next: EximWorkspaceState) => Promise<boolean>;
  onResetSeed: () => Promise<boolean>;
  onNotify: (msg: string) => void;
}

const FX_KEYS: CurrencyCode[] = ['USD', 'EUR', 'CNY', 'JPY', 'SGD', 'KRW'];

export function SettingsView({
  state,
  onUpdateNdpbm,
  onImportState,
  onResetSeed,
  onNotify,
}: SettingsViewProps) {
  const [rates, setRates] = useState<Record<CurrencyCode, number>>(state.ndpbmRates);
  const [isSavingRates, setIsSavingRates] = useState(false);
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
      if (parsed.ndpbmRates) setRates(parsed.ndpbmRates);
      onNotify('Backup JSON berhasil dipulihkan.');
    } catch {
      onNotify('Gagal membaca file backup JSON.');
    } finally {
      setIsImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSaveRates = async () => {
    if (isSavingRates) return;
    setIsSavingRates(true);
    try {
      const ok = await onUpdateNdpbm(rates);
      if (ok) onNotify('Kurs NDPBM default diperbarui.');
    } finally {
      setIsSavingRates(false);
    }
  };

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Data &amp; Pengaturan</h1>
          <p className="page-subtitle">
            Perbarui kurs pajak (NDPBM) mingguan serta ekspor/impor backup data workspace.
          </p>
        </div>
      </div>

      <div className="grid-2">
        {/* NDPBM Rates */}
        <section className="surface surface-pad stack-md">
          <div>
            <h2 className="surface-title">Kurs Pajak (NDPBM) Default</h2>
            <p className="text-xs text-muted" style={{ marginTop: 2 }}>
              Digunakan sebagai nilai awal di Kalkulator Bea Masuk dan tampil di sidebar.
            </p>
          </div>
          <div className="form-grid-2">
            {FX_KEYS.map((cur) => (
              <div key={cur} className="field">
                <label className="field-label" htmlFor={`rate-${cur}`}>1 {cur} → IDR</label>
                <input
                  id={`rate-${cur}`}
                  type="number"
                  step="0.1"
                  min="0"
                  className="input mono"
                  value={rates[cur]}
                  onChange={(e) =>
                    setRates((prev) => ({ ...prev, [cur]: Number(e.target.value) || 0 }))
                  }
                />
              </div>
            ))}
          </div>
          <button
            type="button"
            className="btn btn-primary"
            style={{ alignSelf: 'flex-start' }}
            disabled={isSavingRates}
            onClick={handleSaveRates}
          >
            <Save size={15} />
            {isSavingRates ? 'Menyimpan...' : 'Simpan Kurs NDPBM'}
          </button>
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

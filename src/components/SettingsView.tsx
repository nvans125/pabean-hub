import { useRef, useState } from 'react';
import { Download, RotateCcw, Save, Upload } from 'lucide-react';
import type { CompanyProfile, CurrencyCode, EximWorkspaceState } from '../types/exim';
import { buildShipmentsCsv, downloadTextFile, getTodayIso } from '../lib/format';
import { estimateStorageBytes } from '../lib/storage';

interface SettingsViewProps {
  state: EximWorkspaceState;
  onUpdateCompany: (company: CompanyProfile) => void;
  onUpdateNdpbm: (rates: Record<CurrencyCode, number>) => void;
  onImportState: (next: EximWorkspaceState) => void;
  onResetSeed: () => void;
  onNotify: (msg: string) => void;
}

const FX_KEYS: CurrencyCode[] = ['USD', 'EUR', 'CNY', 'JPY', 'SGD', 'KRW'];

export function SettingsView({
  state,
  onUpdateCompany,
  onUpdateNdpbm,
  onImportState,
  onResetSeed,
  onNotify,
}: SettingsViewProps) {
  const [company, setCompany] = useState<CompanyProfile>(state.company);
  const [rates, setRates] = useState<Record<CurrencyCode, number>>(state.ndpbmRates);
  const fileRef = useRef<HTMLInputElement>(null);

  const storageKb = (estimateStorageBytes() / 1024).toFixed(1);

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
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as EximWorkspaceState;
      if (!parsed || !Array.isArray(parsed.shipments)) {
        onNotify('Format file backup tidak valid.');
        return;
      }
      onImportState(parsed);
      setCompany(parsed.company ?? state.company);
      setRates(parsed.ndpbmRates ?? state.ndpbmRates);
      onNotify('Backup JSON berhasil dipulihkan.');
    } catch {
      onNotify('Gagal membaca file backup JSON.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Data, Kurs NDPBM &amp; Pengaturan</h1>
          <p className="page-subtitle">
            Kelola profil perusahaan PPJK untuk kop penawaran, perbarui kurs pajak mingguan, serta ekspor/impor backup data lokal.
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
            onClick={() => {
              onUpdateNdpbm(rates);
              onNotify('Kurs NDPBM default diperbarui.');
            }}
          >
            <Save size={15} />
            Simpan Kurs NDPBM
          </button>
        </section>

        {/* Backup & Storage */}
        <section className="surface surface-pad stack-md">
          <div>
            <h2 className="surface-title">Penyimpanan &amp; Backup Data</h2>
            <p className="text-xs text-muted" style={{ marginTop: 2 }}>
              Saat ini seluruh data tersimpan lokal di browser Anda (ukuran terpakai: <strong>{storageKb} KB</strong>).
            </p>
          </div>

          <div className="notice notice-teal">
            <span className="text-xs">
              Lakukan backup JSON secara berkala agar data shipment, relasi, dan HS Code kustom tetap aman saat berpindah perangkat atau membersihkan browser.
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
              onClick={() => fileRef.current?.click()}
            >
              <Upload size={15} />
              Pulihkan dari JSON
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                if (window.confirm('Reset seluruh data workspace ke data contoh bawaan?')) {
                  onResetSeed();
                  onNotify('Workspace di-reset ke data contoh.');
                }
              }}
            >
              <RotateCcw size={15} />
              Reset Data Contoh
            </button>
          </div>
        </section>
      </div>

      {/* Company Profile */}
      <section className="surface surface-pad stack-md">
        <div>
          <h2 className="surface-title">Profil Perusahaan (Kop Surat Penawaran PPJK)</h2>
          <p className="text-xs text-muted" style={{ marginTop: 2 }}>
            Ditampilkan pada dokumen cetak / PDF penawaran jasa kepabeanan.
          </p>
        </div>
        <div className="form-grid-3">
          <div className="field">
            <label className="field-label">Nama Perusahaan</label>
            <input
              className="input"
              value={company.name}
              onChange={(e) => setCompany({ ...company, name: e.target.value })}
            />
          </div>
          <div className="field">
            <label className="field-label">No. Izin PPJK</label>
            <input
              className="input mono"
              value={company.ppjkLicense}
              onChange={(e) => setCompany({ ...company, ppjkLicense: e.target.value })}
            />
          </div>
          <div className="field">
            <label className="field-label">NPWP</label>
            <input
              className="input mono"
              value={company.npwp}
              onChange={(e) => setCompany({ ...company, npwp: e.target.value })}
            />
          </div>
        </div>
        <div className="form-grid-2">
          <div className="field">
            <label className="field-label">Tagline / Layanan</label>
            <input
              className="input"
              value={company.tagline}
              onChange={(e) => setCompany({ ...company, tagline: e.target.value })}
            />
          </div>
          <div className="field">
            <label className="field-label">PIC Default (Shipment Baru)</label>
            <input
              className="input"
              value={company.defaultPic}
              onChange={(e) => setCompany({ ...company, defaultPic: e.target.value })}
            />
          </div>
        </div>
        <div className="form-grid-3">
          <div className="field">
            <label className="field-label">Telepon / WA</label>
            <input
              className="input"
              value={company.phone}
              onChange={(e) => setCompany({ ...company, phone: e.target.value })}
            />
          </div>
          <div className="field">
            <label className="field-label">Email</label>
            <input
              className="input"
              value={company.email}
              onChange={(e) => setCompany({ ...company, email: e.target.value })}
            />
          </div>
          <div className="field">
            <label className="field-label">Rekening Pembayaran</label>
            <input
              className="input"
              value={company.bankInfo}
              onChange={(e) => setCompany({ ...company, bankInfo: e.target.value })}
            />
          </div>
        </div>
        <div className="field">
          <label className="field-label">Alamat Kantor</label>
          <input
            className="input"
            value={company.address}
            onChange={(e) => setCompany({ ...company, address: e.target.value })}
          />
        </div>
        <button
          type="button"
          className="btn btn-primary"
          style={{ alignSelf: 'flex-start' }}
          onClick={() => {
            onUpdateCompany(company);
            onNotify('Profil perusahaan berhasil disimpan.');
          }}
        >
          <Save size={15} />
          Simpan Profil
        </button>
      </section>
    </div>
  );
}

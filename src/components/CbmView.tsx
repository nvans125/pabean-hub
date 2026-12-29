import { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { CartonRow } from '../types/exim';
import { calculateCbm } from '../lib/cbmMath';
import { formatNumber, generateId } from '../lib/format';

export function CbmView() {
  const [rows, setRows] = useState<CartonRow[]>([
    {
      id: 'ctn-1',
      label: 'Karton Inverter Tipe A',
      lengthCm: 60,
      widthCm: 45,
      heightCm: 40,
      qty: 120,
      weightPerCartonKg: 18.5,
    },
    {
      id: 'ctn-2',
      label: 'Karton Panel Kontrol',
      lengthCm: 80,
      widthCm: 60,
      heightCm: 55,
      qty: 40,
      weightPerCartonKg: 26,
    },
  ]);

  const result = useMemo(() => calculateCbm(rows), [rows]);

  const updateRow = (id: string, patch: Partial<CartonRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Kalkulator CBM &amp; Kapasitas Kontainer</h1>
          <p className="page-subtitle">
            Hitung volume kubikasi (CBM), berat volumetrik Air Cargo (÷6.000), chargeable weight LCL (W/M), dan utilisasi kontainer 20GP / 40GP / 40HC.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() =>
            setRows((prev) => [
              ...prev,
              {
                id: generateId('ctn'),
                label: 'Karton Baru',
                lengthCm: 50,
                widthCm: 40,
                heightCm: 40,
                qty: 10,
                weightPerCartonKg: 15,
              },
            ])
          }
        >
          <Plus size={15} />
          Tambah Dimensi
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid-4">
        <div className="kpi-card">
          <div className="kpi-label">Total Kubikasi</div>
          <div className="kpi-value mono">{result.totalCbm.toFixed(2)} m³</div>
          <div className="kpi-meta">{result.totalCartons} total karton/palet</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Berat Aktual</div>
          <div className="kpi-value mono">{formatNumber(result.totalWeightKg)} kg</div>
          <div className="kpi-meta">{(result.totalWeightKg / 1000).toFixed(2)} metrik ton</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Chargeable Air (÷6000)</div>
          <div className="kpi-value mono">{formatNumber(result.airChargeableKg)} kg</div>
          <div className="kpi-meta">Volumetrik: {formatNumber(result.airVolumetricKg)} kg</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Chargeable Sea LCL</div>
          <div className="kpi-value mono">{result.seaLclChargeableWm.toFixed(2)} R/T</div>
          <div className="kpi-meta">Basis W/M (1 ton = 1 CBM)</div>
        </div>
      </div>

      <div className="notice notice-teal">
        <span className="font-semibold">{result.recommendation}</span>
      </div>

      <div className="grid-calc">
        <section className="surface">
          <div className="surface-header">
            <h2 className="surface-title">Daftar Dimensi Kemasan</h2>
            <span className="text-xs text-muted">Satuan: cm &amp; kg</span>
          </div>
          <div>
            {rows.map((row, idx) => (
              <div key={row.id} className="item-editor-row">
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <input
                    className="input input-sm"
                    style={{ flex: 1, minWidth: 0 }}
                    aria-label="Nama item karton"
                    value={row.label}
                    onChange={(e) => updateRow(row.id, { label: e.target.value })}
                  />
                  <span className="badge badge-teal mono" style={{ flexShrink: 0 }}>
                    {result.rowMetrics[idx]?.rowCbm.toFixed(2)}{'\u00A0'}m³
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    style={{ height: 30, width: 30, flexShrink: 0 }}
                    disabled={rows.length === 1}
                    onClick={() => setRows((prev) => prev.filter((r) => r.id !== row.id))}
                    aria-label="Hapus baris"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="form-grid-5">
                  <div className="field">
                    <label className="field-label">P (cm)</label>
                    <input
                      type="number"
                      min="0"
                      className="input input-sm mono"
                      value={row.lengthCm}
                      onChange={(e) => updateRow(row.id, { lengthCm: Number(e.target.value) || 0 })}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">L (cm)</label>
                    <input
                      type="number"
                      min="0"
                      className="input input-sm mono"
                      value={row.widthCm}
                      onChange={(e) => updateRow(row.id, { widthCm: Number(e.target.value) || 0 })}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">T (cm)</label>
                    <input
                      type="number"
                      min="0"
                      className="input input-sm mono"
                      value={row.heightCm}
                      onChange={(e) => updateRow(row.id, { heightCm: Number(e.target.value) || 0 })}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">Qty</label>
                    <input
                      type="number"
                      min="0"
                      className="input input-sm mono"
                      value={row.qty}
                      onChange={(e) => updateRow(row.id, { qty: Number(e.target.value) || 0 })}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">Kg/Ktn</label>
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      className="input input-sm mono"
                      value={row.weightPerCartonKg}
                      onChange={(e) =>
                        updateRow(row.id, { weightPerCartonKg: Number(e.target.value) || 0 })
                      }
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Container utilization meters */}
        <section className="surface surface-pad stack-md">
          <div>
            <h2 className="surface-title">Estimasi Utilisasi Kontainer</h2>
            <p className="text-xs text-muted">
              Menggunakan kapasitas muat praktis (ruang susun efektif) agar estimasi aman.
            </p>
          </div>
          {result.containers.map((c) => {
            const isFirstFit =
              c.fitsSingle &&
              result.containers
                .slice(0, result.containers.indexOf(c))
                .every((prev) => !prev.fitsSingle);
            const volCapped = Math.min(100, c.volumeFillPct);
            const wtCapped = Math.min(100, c.weightFillPct);
            return (
              <div
                key={c.spec.code}
                className={`container-meter-card ${isFirstFit ? 'recommended' : ''}`}
              >
                <div className="row-between" style={{ marginBottom: 8 }}>
                  <div>
                    <div className="font-semibold text-sm">{c.spec.label}</div>
                    <div className="text-xs text-muted mono">
                      {c.spec.innerDims} • Praktis {c.spec.practicalCbm}{'\u00A0'}m³
                    </div>
                  </div>
                  <span
                    className={`badge ${
                      c.fitsSingle ? (isFirstFit ? 'badge-teal' : 'badge-green') : 'badge-amber'
                    }`}
                  >
                    {c.containersNeeded}× unit
                  </span>
                </div>
                <div className="stack-sm" style={{ gap: 6 }}>
                  <div>
                    <div className="row-between text-xs" style={{ marginBottom: 2 }}>
                      <span className="text-secondary">Ruang (CBM)</span>
                      <span className="mono">{c.volumeFillPct.toFixed(1)}%</span>
                    </div>
                    <div className="progress-track" style={{ height: 6 }}>
                      <div
                        className={`progress-fill ${c.volumeFillPct > 100 ? 'red' : ''}`}
                        style={{ width: `${volCapped}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="row-between text-xs" style={{ marginBottom: 2 }}>
                      <span className="text-secondary">Payload ({formatNumber(c.spec.maxPayloadKg)} kg)</span>
                      <span className="mono">{c.weightFillPct.toFixed(1)}%</span>
                    </div>
                    <div className="progress-track" style={{ height: 6 }}>
                      <div
                        className={`progress-fill ${c.weightFillPct > 100 ? 'red' : 'blue'}`}
                        style={{ width: `${wtCapped}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
}

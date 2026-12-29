import { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Info,
  MessageSquare,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import type {
  CalcItemRow,
  CurrencyCode,
  HsCodeEntry,
  Incoterm,
  LocalCharge,
  Pph22Mode,
  PpnMode,
  SavedCalculation,
} from '../types/exim';
import { calculateCustomsDuty, getPph22Rate, getPpnRate } from '../lib/customsMath';
import {
  copyToClipboard,
  formatFx,
  formatIdr,
  generateId,
  getTodayIso,
} from '../lib/format';
import { buildDutyEstimateWaText } from '../lib/whatsapp';

interface CalculatorViewProps {
  ndpbmRates: Record<CurrencyCode, number>;
  savedCalculations: SavedCalculation[];
  initialHsCode: HsCodeEntry | null;
  onSaveCalculation: (calc: SavedCalculation) => Promise<boolean> | boolean | void;
  onDeleteCalculation: (id: string) => Promise<boolean> | void;
  onNotify: (msg: string) => void;
}

const CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'CNY', 'JPY', 'SGD', 'KRW', 'IDR'];
const INCOTERMS: Incoterm[] = ['FOB', 'CIF', 'CFR', 'EXW', 'DAP', 'DDP'];

export function CalculatorView({
  ndpbmRates,
  savedCalculations,
  initialHsCode,
  onSaveCalculation,
  onDeleteCalculation,
  onNotify,
}: CalculatorViewProps) {
  const [title, setTitle] = useState(
    initialHsCode
      ? `Simulasi ${initialHsCode.code} (${initialHsCode.category})`
      : 'Simulasi Impor Inverter Industri (Shekou → Priok)'
  );
  const [incoterm, setIncoterm] = useState<Incoterm>('FOB');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const ndpbm = ndpbmRates[currency];
  const [inlandOrigin, setInlandOrigin] = useState<number>(0);
  const [freight, setFreight] = useState<number>(1850);
  const [insurance, setInsurance] = useState<number>(0);
  const [autoInsurance, setAutoInsurance] = useState<boolean>(true);
  const [ppnMode, setPpnMode] = useState<PpnMode>('DPP_NILAI_LAIN');
  const [pph22Mode, setPph22Mode] = useState<Pph22Mode>('API_2_5');
  const [useFta, setUseFta] = useState<boolean>(true);
  const [totalUnits, setTotalUnits] = useState<number>(120);

  const [items, setItems] = useState<CalcItemRow[]>(() =>
    initialHsCode
      ? [
          {
            id: `calcrow-${initialHsCode.id}`,
            hsCode: initialHsCode.code,
            description: initialHsCode.description.slice(0, 60),
            goodsValue: 25000,
            bmMfnRate: initialHsCode.bmMfn,
            bmFtaRate: initialHsCode.bmFta,
            bmtRate: initialHsCode.bmt,
            cukaiIdr: 0,
            ppnbmRate: 0,
          },
        ]
      : [
          {
            id: 'row-1',
            hsCode: '8504.40.90',
            description: 'Inverter & Power Supply Industri',
            goodsValue: 48000,
            bmMfnRate: 5,
            bmFtaRate: 0,
            bmtRate: 0,
            cukaiIdr: 0,
            ppnbmRate: 0,
          },
          {
            id: 'row-2',
            hsCode: '8422.40.00',
            description: 'Unit Aksesori Pengemas Otomatis',
            goodsValue: 18210,
            bmMfnRate: 5,
            bmFtaRate: 0,
            bmtRate: 0,
            cukaiIdr: 0,
            ppnbmRate: 0,
          },
        ]
  );

  const [localCharges, setLocalCharges] = useState<LocalCharge[]>([
    { id: 'lc-1', label: 'D/O, THC & Adm Pelayaran', amountIdr: 5800000 },
    { id: 'lc-2', label: 'Penumpukan TPS & Lift On/Off', amountIdr: 2200000 },
    { id: 'lc-3', label: 'Trucking Pelabuhan → Gudang', amountIdr: 3650000 },
    { id: 'lc-4', label: 'Biaya Administrasi & Dokumen Internal', amountIdr: 750000 },
  ]);

  const result = useMemo(
    () =>
      calculateCustomsDuty({
        incoterm,
        ndpbm,
        inlandOrigin,
        freight,
        insurance,
        autoInsurance,
        ppnMode,
        pph22Mode,
        useFta,
        items,
        localCharges,
        totalUnits,
      }),
    [
      incoterm,
      ndpbm,
      inlandOrigin,
      freight,
      insurance,
      autoInsurance,
      ppnMode,
      pph22Mode,
      useFta,
      items,
      localCharges,
      totalUnits,
    ]
  );

  const handleCurrencyChange = (next: CurrencyCode) => {
    setCurrency(next);
  };

  const updateItem = (id: string, patch: Partial<CalcItemRow>) => {
    setItems((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: generateId('calcrow'),
        hsCode: '',
        description: 'Pos Barang Baru',
        goodsValue: 5000,
        bmMfnRate: 5,
        bmFtaRate: 0,
        bmtRate: 0,
        cukaiIdr: 0,
        ppnbmRate: 0,
      },
    ]);
  };

  const updateCharge = (id: string, patch: Partial<LocalCharge>) => {
    setLocalCharges((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const handleCopySummary = async () => {
    await copyToClipboard(
      buildDutyEstimateWaText({ title, incoterm, currency, ndpbm, useFta, result })
    );
    onNotify('Ringkasan estimasi Bea Masuk & Landed Cost disalin (format WA).');
  };

  const handleSaveSnapshot = async () => {
    const ok = await onSaveCalculation({
      id: generateId('calc'),
      title: title.trim() || `Kalkulasi ${getTodayIso()}`,
      createdAt: getTodayIso(),
      currency,
      ndpbm,
      cifForeign: result.cifForeign,
      totalBillingIdr: result.activeTotals.totalBillingIdr,
      totalLandedCostIdr: result.totalLandedCostIdr,
      ftaApplied: useFta,
      savingsIdr: result.savingsIdr,
    });
    if (ok === false) return;
    onNotify('Hasil kalkulasi disimpan.');
  };

  const mfnBarPct = 100;
  const ftaBarPct =
    result.mfnTotals.totalBillingIdr > 0
      ? Math.round((result.ftaTotals.totalBillingIdr / result.mfnTotals.totalBillingIdr) * 100)
      : 0;

  return (
    <div className="stack-lg">
      <div className="page-header no-print" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Kalkulator Bea Masuk, PDRI &amp; Landed Cost</h1>
          <p className="page-subtitle">
            Mendukung invoice multi-HS Code, konversi Incoterms ke CIF, pembulatan Rp 1.000 ala DJBC, dan komparasi tarif MFN vs SKA/FTA.
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary" onClick={handleSaveSnapshot}>
            <BookmarkPlus size={15} />
            Simpan Riwayat
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
            <Printer size={15} />
            Cetak
          </button>
          <button type="button" className="btn btn-teal" onClick={handleCopySummary}>
            <MessageSquare size={15} />
            Salin WA
          </button>
        </div>
      </div>

      <div className="notice notice-amber no-print">
        <Info size={16} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>
          <strong>Perhatian Regulasi:</strong> Kurs NDPBM Kemenkeu berubah mingguan dan tarif BTKI/BMT/Lartas mengikuti ketentuan PMK &amp; INSW terbaru. Pastikan memverifikasi ulang sebelum submit PIB di CEISA 4.0.
        </span>
      </div>

      <div className="grid-calc">
        {/* Left column: Inputs */}
        <div className="stack-md no-print">
          {/* Valuation & Tax Params */}
          <section className="surface surface-pad stack-md">
            <div className="row-between">
              <h2 className="surface-title">Parameter Nilai Pabean &amp; Pajak</h2>
              <div className="tabs">
                <button
                  type="button"
                  className={`tab-btn ${!useFta ? 'active' : ''}`}
                  onClick={() => setUseFta(false)}
                >
                  MFN (Umum)
                </button>
                <button
                  type="button"
                  className={`tab-btn ${useFta ? 'active' : ''}`}
                  onClick={() => setUseFta(true)}
                >
                  SKA / FTA
                </button>
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="calc-title">Referensi / Nama Simulasi</label>
              <input
                id="calc-title"
                className="input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="form-grid-4">
              <div className="field">
                <label className="field-label" htmlFor="calc-incoterm">Incoterm</label>
                <select
                  id="calc-incoterm"
                  className="select"
                  value={incoterm}
                  onChange={(e) => setIncoterm(e.target.value as Incoterm)}
                >
                  {INCOTERMS.map((inc) => (
                    <option key={inc} value={inc}>{inc}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="calc-currency">Valuta</label>
                <select
                  id="calc-currency"
                  className="select"
                  value={currency}
                  onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="calc-ndpbm">Kurs NDPBM Otomatis (IDR)</label>
                <input
                  id="calc-ndpbm"
                  type="text"
                  className="input mono"
                  value={ndpbm}
                  readOnly
                  title="Diambil otomatis dari Kurs Pajak Kemenkeu"
                  style={{ background: 'var(--bg-subtle, #f8fafc)', color: 'var(--text-secondary)' }}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="calc-units">Total Qty (Unit)</label>
                <input
                  id="calc-units"
                  type="number"
                  min="1"
                  className="input mono"
                  value={totalUnits}
                  onChange={(e) => setTotalUnits(Number(e.target.value) || 1)}
                />
              </div>
            </div>

            {(incoterm === 'EXW' || incoterm === 'FOB' || incoterm === 'CFR') && (
              <div className="form-grid-3">
                {incoterm === 'EXW' && (
                  <div className="field">
                    <label className="field-label" htmlFor="calc-inland">Inland Origin ({currency})</label>
                    <input
                      id="calc-inland"
                      type="number"
                      min="0"
                      className="input mono"
                      value={inlandOrigin}
                      onChange={(e) => setInlandOrigin(Number(e.target.value) || 0)}
                    />
                  </div>
                )}
                {(incoterm === 'EXW' || incoterm === 'FOB') && (
                  <div className="field">
                    <label className="field-label" htmlFor="calc-freight">Ocean / Air Freight ({currency})</label>
                    <input
                      id="calc-freight"
                      type="number"
                      min="0"
                      className="input mono"
                      value={freight}
                      onChange={(e) => setFreight(Number(e.target.value) || 0)}
                    />
                  </div>
                )}
                <div className="field">
                  <div className="row-between" style={{ gap: 6, flexWrap: 'nowrap' }}>
                    <label className="field-label" htmlFor="calc-ins" style={{ whiteSpace: 'nowrap' }}>
                      Asuransi ({currency})
                    </label>
                    <label
                      className="text-xs text-muted"
                      style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer', whiteSpace: 'nowrap' }}
                    >
                      <input
                        type="checkbox"
                        checked={autoInsurance}
                        onChange={(e) => setAutoInsurance(e.target.checked)}
                      />
                      Auto 0,5%
                    </label>
                  </div>
                  <input
                    id="calc-ins"
                    type="number"
                    min="0"
                    step="0.01"
                    className="input mono"
                    disabled={autoInsurance}
                    value={autoInsurance ? Number(result.effectiveInsurance.toFixed(2)) : insurance}
                    onChange={(e) => setInsurance(Number(e.target.value) || 0)}
                  />
                </div>
              </div>
            )}

            <div className="form-grid-2">
              <div className="field">
                <label className="field-label" htmlFor="calc-ppn-mode">Skema PPN Impor</label>
                <select
                  id="calc-ppn-mode"
                  className="select"
                  value={ppnMode}
                  onChange={(e) => setPpnMode(e.target.value as PpnMode)}
                >
                  {(['DPP_NILAI_LAIN', 'PPN_11', 'PPN_12', 'BEBAS'] as PpnMode[]).map((m) => (
                    <option key={m} value={m}>{getPpnRate(m).label}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="calc-pph-mode">Tarif PPh Pasal 22 Impor</label>
                <select
                  id="calc-pph-mode"
                  className="select"
                  value={pph22Mode}
                  onChange={(e) => setPph22Mode(e.target.value as Pph22Mode)}
                >
                  {(['API_2_5', 'NON_API_7_5', 'KHUSUS_7_5', 'KHUSUS_10', 'BEBAS_0'] as Pph22Mode[]).map((m) => (
                    <option key={m} value={m}>{getPph22Rate(m).label}</option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Multi-HS Items */}
          <section className="surface">
            <div className="surface-header">
              <div>
                <h2 className="surface-title">Pos Barang / Multi-HS Code ({items.length})</h2>
                <p className="text-xs text-muted">
                  Freight &amp; asuransi dialokasikan proporsional per nilai barang sesuai praktik PIB.
                </p>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={addItem}>
                <Plus size={14} />
                Tambah Pos
              </button>
            </div>
            <div>
              {items.map((item, idx) => (
                <div key={item.id} className="item-editor-row">
                  <div style={{ display: 'flex', gap: 10, alignItems: 'end' }}>
                    <div className="field" style={{ width: 132, flexShrink: 0 }}>
                      <label className="field-label">HS Code #{idx + 1}</label>
                      <input
                        className="input input-sm mono"
                        value={item.hsCode}
                        placeholder="8504.40.90"
                        onChange={(e) => updateItem(item.id, { hsCode: e.target.value })}
                      />
                    </div>
                    <div className="field" style={{ flex: 1, minWidth: 0 }}>
                      <label className="field-label">Uraian Barang</label>
                      <input
                        className="input input-sm"
                        value={item.description}
                        onChange={(e) => updateItem(item.id, { description: e.target.value })}
                      />
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      style={{ height: 31, width: 31, flexShrink: 0 }}
                      disabled={items.length === 1}
                      onClick={() => setItems((prev) => prev.filter((r) => r.id !== item.id))}
                      aria-label="Hapus pos barang"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div className="form-grid-4">
                    <div className="field">
                      <label className="field-label">Nilai ({currency})</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="input input-sm mono"
                        value={item.goodsValue}
                        onChange={(e) =>
                          updateItem(item.id, { goodsValue: Number(e.target.value) || 0 })
                        }
                      />
                    </div>
                    <div className="field">
                      <label className="field-label">BM MFN (%)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        className="input input-sm mono"
                        value={item.bmMfnRate}
                        onChange={(e) =>
                          updateItem(item.id, { bmMfnRate: Number(e.target.value) || 0 })
                        }
                      />
                    </div>
                    <div className="field">
                      <label className="field-label">BM FTA (%)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        className="input input-sm mono"
                        value={item.bmFtaRate}
                        onChange={(e) =>
                          updateItem(item.id, { bmFtaRate: Number(e.target.value) || 0 })
                        }
                      />
                    </div>
                    <div className="field">
                      <label className="field-label">BMT (%)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        className="input input-sm mono"
                        value={item.bmtRate}
                        onChange={(e) =>
                          updateItem(item.id, { bmtRate: Number(e.target.value) || 0 })
                        }
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Local / Port Charges */}
          <section className="surface">
            <div className="surface-header">
              <h2 className="surface-title">Biaya Lokal &amp; Pelabuhan</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  setLocalCharges((prev) => [
                    ...prev,
                    { id: generateId('lc'), label: 'Biaya Tambahan', amountIdr: 0 },
                  ])
                }
              >
                <Plus size={14} />
                Tambah Biaya
              </button>
            </div>
            <div className="surface-body stack-sm">
              {localCharges.map((lc) => (
                <div key={lc.id} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <input
                    className="input input-sm"
                    style={{ flex: 1 }}
                    value={lc.label}
                    onChange={(e) => updateCharge(lc.id, { label: e.target.value })}
                  />
                  <div className="input-prefix-wrap" style={{ width: 170 }}>
                    <span className="input-prefix">Rp</span>
                    <input
                      type="number"
                      min="0"
                      step="50000"
                      className="input input-sm mono"
                      value={lc.amountIdr}
                      onChange={(e) =>
                        updateCharge(lc.id, { amountIdr: Number(e.target.value) || 0 })
                      }
                    />
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={() => setLocalCharges((prev) => prev.filter((c) => c.id !== lc.id))}
                    aria-label="Hapus biaya lokal"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right column: Sticky Breakdown Summary */}
        <div className="stack-md sticky-panel">
          <section className="surface surface-pad print-sheet stack-md">
            <div>
              <div className="row-between" style={{ marginBottom: 4 }}>
                <span className="badge badge-teal">
                  {useFta ? 'Skema SKA / FTA' : 'Skema Umum MFN'}
                </span>
                <span className="mono text-xs text-muted">{incoterm} • {currency}</span>
              </div>
              <h2 className="surface-title" style={{ fontSize: '1.05rem' }}>
                Ringkasan Pungutan &amp; Landed Cost
              </h2>
              <p className="text-xs text-muted print-only" style={{ marginTop: 4 }}>
                {title} — Kurs NDPBM: {formatIdr(ndpbm)} / {currency}
              </p>
            </div>

            <div>
              <div className="summary-row">
                <span className="text-secondary">Nilai Barang ({incoterm})</span>
                <span className="mono font-medium">{formatFx(result.totalGoodsForeign, currency)}</span>
              </div>
              {result.effectiveInland > 0 && (
                <div className="summary-row">
                  <span className="text-secondary">Inland Origin</span>
                  <span className="mono">{formatFx(result.effectiveInland, currency)}</span>
                </div>
              )}
              {result.effectiveFreight > 0 && (
                <div className="summary-row">
                  <span className="text-secondary">Freight</span>
                  <span className="mono">{formatFx(result.effectiveFreight, currency)}</span>
                </div>
              )}
              {result.effectiveInsurance > 0 && (
                <div className="summary-row">
                  <span className="text-secondary">Asuransi {autoInsurance ? '(0,5%)' : ''}</span>
                  <span className="mono">{formatFx(result.effectiveInsurance, currency)}</span>
                </div>
              )}
              <div className="summary-row">
                <span className="font-semibold">Total CIF (Nilai Pabean)</span>
                <span className="mono font-semibold">{formatIdr(result.cifIdr)}</span>
              </div>
            </div>

            <div className="divider-line" style={{ margin: '2px 0' }} />

            <div>
              <div className="summary-row">
                <span className="text-secondary">Bea Masuk (BM)</span>
                <span className="mono font-medium">{formatIdr(result.activeTotals.bmIdr)}</span>
              </div>
              {result.activeTotals.bmtIdr > 0 && (
                <div className="summary-row">
                  <span className="text-secondary">BMT (BMAD/BMTP)</span>
                  <span className="mono font-medium">{formatIdr(result.activeTotals.bmtIdr)}</span>
                </div>
              )}
              <div className="summary-row">
                <span className="text-secondary">Nilai Impor (DPP)</span>
                <span className="mono">{formatIdr(result.activeTotals.nilaiImporIdr)}</span>
              </div>
              <div className="summary-row">
                <span className="text-secondary">{getPpnRate(ppnMode).label}</span>
                <span className="mono font-medium">{formatIdr(result.activeTotals.ppnIdr)}</span>
              </div>
              <div className="summary-row">
                <span className="text-secondary">PPh 22 — {getPph22Rate(pph22Mode).label}</span>
                <span className="mono font-medium">{formatIdr(result.activeTotals.pph22Idr)}</span>
              </div>
              <div className="summary-row total">
                <span>Billing DJBC</span>
                <span className="mono" style={{ color: 'var(--teal-700)' }}>
                  {formatIdr(result.activeTotals.totalBillingIdr)}
                </span>
              </div>
              <div className="summary-row" style={{ paddingTop: 2 }}>
                <span className="text-xs text-muted">Beban Pajak Efektif atas CIF</span>
                <span className="mono text-xs font-semibold">
                  {result.effectiveTaxRatePct.toFixed(2)}%
                </span>
              </div>
            </div>

            <div className="divider-line" style={{ margin: '2px 0' }} />

            <div>
              <div className="summary-row">
                <span className="text-secondary">Biaya Lokal</span>
                <span className="mono font-medium">{formatIdr(result.localChargesTotalIdr)}</span>
              </div>
              <div className="summary-row total">
                <span>Total Landed Cost</span>
                <span className="mono">{formatIdr(result.totalLandedCostIdr)}</span>
              </div>
              <div className="summary-row" style={{ paddingTop: 2 }}>
                <span className="text-xs text-muted">Harga Modal / Unit ({totalUnits} unit)</span>
                <span className="mono text-xs font-semibold">{formatIdr(result.unitLandedCostIdr)}</span>
              </div>
            </div>

            {/* MFN vs FTA Comparison */}
            <div className="surface" style={{ backgroundColor: 'var(--bg-subtle)', padding: 14 }}>
              <div className="row-between" style={{ marginBottom: 8 }}>
                <span className="text-xs font-semibold">Perbandingan Billing MFN vs SKA/FTA</span>
                {result.savingsIdr > 0 && (
                  <span className="badge badge-green">
                    Hemat {formatIdr(result.savingsIdr)}
                  </span>
                )}
              </div>
              <div className="stack-sm">
                <div>
                  <div className="row-between text-xs" style={{ marginBottom: 3 }}>
                    <span className="text-muted">Tanpa SKA (MFN)</span>
                    <span className="mono">{formatIdr(result.mfnTotals.totalBillingIdr)}</span>
                  </div>
                  <div className="progress-track" style={{ height: 6 }}>
                    <div className="progress-fill amber" style={{ width: `${mfnBarPct}%` }} />
                  </div>
                </div>
                <div>
                  <div className="row-between text-xs" style={{ marginBottom: 3 }}>
                    <span className="text-muted">Dengan SKA (FTA)</span>
                    <span className="mono">{formatIdr(result.ftaTotals.totalBillingIdr)}</span>
                  </div>
                  <div className="progress-track" style={{ height: 6 }}>
                    <div className="progress-fill green" style={{ width: `${ftaBarPct}%` }} />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {savedCalculations.length > 0 && (
            <section className="surface no-print">
              <div className="surface-header">
                <h2 className="surface-title" style={{ fontSize: '0.88rem' }}>
                  Riwayat Kalkulasi ({savedCalculations.length})
                </h2>
              </div>
              <div>
                {savedCalculations.slice(0, 5).map((c) => (
                  <div key={c.id} className="watch-item" style={{ cursor: 'default' }}>
                    <div style={{ minWidth: 0 }}>
                      <div className="text-sm font-medium truncate">{c.title}</div>
                      <div className="text-xs text-muted mono">
                        Billing {formatIdr(c.totalBillingIdr)} • {c.ftaApplied ? 'FTA' : 'MFN'}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      onClick={() => onDeleteCalculation(c.id)}
                      aria-label="Hapus riwayat"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { X } from 'lucide-react';
import type {
  ContainerSize,
  CurrencyCode,
  CustomsLane,
  DocType,
  Incoterm,
  Shipment,
  ShipmentDirection,
  ShipmentMode,
  ShipmentStatus,
} from '../types/exim';
import { LANE_LABEL, SHIPMENT_STATUS_LABEL, SHIPMENT_STATUS_ORDER } from '../types/exim';
import { CHECKLIST_TEMPLATES, instantiateChecklist } from '../data/seedData';
import {
  BC25_LANE_OPTIONS,
  buildBc25Checklist,
  canCloseShipment,
  hasCheckedInvoiceInterchange,
  upsertInvoiceInterchangeItem,
} from '../lib/companyRules';
import { generateId, getTodayIso } from '../lib/format';

interface ShipmentFormModalProps {
  initial?: Shipment | null;
  defaultPic: string;
  onSave: (shipment: Shipment) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

const DOC_TYPES: DocType[] = ['PIB 2.0', 'BC 2.3', 'BC 1.6', 'PEB 3.0', 'BC 2.5', 'BC 4.0'];
const CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'CNY', 'JPY', 'SGD', 'KRW', 'IDR'];
const INCOTERMS: Incoterm[] = ['FOB', 'CIF', 'CFR', 'EXW', 'DAP', 'DDP'];

export function ShipmentFormModal({
  initial,
  defaultPic,
  onSave,
  onClose,
}: ShipmentFormModalProps) {
  const today = getTodayIso();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [direction, setDirection] = useState<ShipmentDirection>(initial?.direction ?? 'import');
  const [docType, setDocType] = useState<DocType>(initial?.docType ?? 'PIB 2.0');
  const [projectName, setProjectName] = useState(initial?.projectName ?? '');
  const [projectCode, setProjectCode] = useState(initial?.projectCode ?? '');
  const [targetClosingDate, setTargetClosingDate] = useState(initial?.targetClosingDate ?? '');
  const [noAju, setNoAju] = useState(
    () =>
      initial?.noAju ??
      `000020-000000-${today.replace(/-/g, '')}-000${Math.floor(100 + Math.random() * 899)}`
  );
  const [nopen, setNopen] = useState(initial?.nopen ?? '');
  const [nopenDate, setNopenDate] = useState(initial?.nopenDate ?? '');
  const [blAwb, setBlAwb] = useState(initial?.blAwb ?? '');
  const [blDate, setBlDate] = useState(initial?.blDate ?? today);
  const [containerNo, setContainerNo] = useState(initial?.containerNo ?? '');
  const [containerSize, setContainerSize] = useState<ContainerSize>(initial?.containerSize ?? '40HC');
  const [mode, setMode] = useState<ShipmentMode>(initial?.mode ?? 'SEA_FCL');
  const [vesselFlight, setVesselFlight] = useState(initial?.vesselFlight ?? '');
  const [importerName, setImporterName] = useState(initial?.importerName ?? '');
  const [counterpartyName, setCounterpartyName] = useState(initial?.counterpartyName ?? '');
  const [country, setCountry] = useState(initial?.country ?? 'China');
  const [pol, setPol] = useState(initial?.pol ?? 'Shanghai, CN');
  const [pod, setPod] = useState(initial?.pod ?? 'Tanjung Priok, ID');
  const [incoterm, setIncoterm] = useState<Incoterm>(
    initial?.docType === 'BC 2.5' ? 'CIF' : (initial?.incoterm ?? 'FOB')
  );
  const [commodity, setCommodity] = useState(initial?.commodity ?? '');
  const [hsCode, setHsCode] = useState(initial?.hsCode ?? '');
  const [currency, setCurrency] = useState<CurrencyCode>(initial?.currency ?? 'USD');
  const [cifValue, setCifValue] = useState(String(initial?.cifValue ?? 0));
  const [estimatedDutyIdr, setEstimatedDutyIdr] = useState(String(initial?.estimatedDutyIdr ?? 0));
  const [billingCode, setBillingCode] = useState(initial?.billingCode ?? '');
  const [billingPaid, setBillingPaid] = useState(initial?.billingPaid ?? false);
  const [eta, setEta] = useState(initial?.eta ?? today);
  const [dischargeDate, setDischargeDate] = useState(initial?.dischargeDate ?? '');
  const [freeTimeDays, setFreeTimeDays] = useState(String(initial?.freeTimeDays ?? 7));
  const [sppbNpeDate, setSppbNpeDate] = useState(initial?.sppbNpeDate ?? '');
  const [lane, setLane] = useState<CustomsLane>(
    initial?.docType === 'BC 2.3' ? 'HIJAU' : (initial?.lane ?? 'BELUM')
  );
  const [status, setStatus] = useState<ShipmentStatus>(initial?.status ?? 'DRAFT');
  const [pic, setPic] = useState(initial?.pic ?? defaultPic);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [templateId, setTemplateId] = useState('tpl-bc20-umum');
  const [hasInvoiceInterchange, setHasInvoiceInterchange] = useState(() =>
    hasCheckedInvoiceInterchange(initial?.checklist ?? [])
  );

  const isBc23 = docType === 'BC 2.3';
  const isBc25 = docType === 'BC 2.5';

  const handleDirectionChange = (next: ShipmentDirection) => {
    setDirection(next);
    if (!initial) {
      setDocType(next === 'import' ? 'PIB 2.0' : 'PEB 3.0');
      setTemplateId(next === 'import' ? 'tpl-bc20-umum' : 'tpl-peb-ekspor');
    }
  };

  const handleDocTypeChange = (next: DocType) => {
    setDocType(next);
    if (next === 'BC 2.3') {
      setLane('HIJAU');
    } else if (next === 'BC 2.5') {
      setIncoterm('CIF');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (isBc25) {
      if (!importerName.trim()) {
        setSaveError('Pemilik Barang wajib diisi.');
        return;
      }
    } else if (isBc23) {
      if (!importerName.trim()) {
        setSaveError('Importir wajib diisi.');
        return;
      }
    } else if (!importerName.trim() || !commodity.trim()) {
      setSaveError('Importir/Eksportir dan Uraian Komoditas wajib diisi.');
      return;
    }
    const baseChecklist = initial?.checklist ?? (isBc25 ? buildBc25Checklist() : instantiateChecklist(templateId, 0));
    const nextChecklist = isBc23
      ? upsertInvoiceInterchangeItem(baseChecklist, hasInvoiceInterchange)
      : baseChecklist;
    if (isBc25 && !billingPaid && lane !== 'BELUM') {
      setSaveError('Bayar Kode Billing BC 2.5 terlebih dahulu sebelum menetapkan Penjaluran (SPPB / SPJK / SPJM).');
      return;
    }
    if (status === 'DONE') {
      const closeCheck = canCloseShipment({ docType, checklist: nextChecklist });
      if (!closeCheck.allowed) {
        setSaveError(
          closeCheck.reason ||
            'INVOICE INTERCHANGE belum ada / belum dicentang. Tidak bisa Closing.'
        );
        return;
      }
    }
    const effectiveStatus: ShipmentStatus = isBc25 && status === 'DONE' ? 'RELEASED' : status;
    const effectiveCommodity =
      isBc23 || isBc25
        ? commodity.trim() || initial?.commodity || projectName.trim() || '-'
        : commodity.trim();
    const effectiveIncoterm: Incoterm = isBc25
      ? 'CIF'
      : isBc23
        ? (initial?.incoterm ?? incoterm)
        : incoterm;
    const effectiveLane: CustomsLane = isBc23 ? 'HIJAU' : lane;
    setSaveError(null);
    setIsSubmitting(true);
    const shipment: Shipment = {
      id: initial?.id ?? generateId('shp'),
      projectCode: projectCode.trim(),
      projectName: projectName.trim() || effectiveCommodity,
      targetClosingDate: isBc25 ? (initial?.targetClosingDate ?? targetClosingDate) : targetClosingDate,
      closedAt: effectiveStatus === 'DONE' ? initial?.closedAt || today : '',
      direction,
      docType,
      noAju: noAju.trim(),
      nopen: nopen.trim(),
      nopenDate,
      blAwb: isBc25 ? (initial?.blAwb ?? blAwb.trim()) : blAwb.trim(),
      blDate: isBc25 ? (initial?.blDate ?? blDate) : blDate,
      containerNo: isBc25 ? (initial?.containerNo ?? containerNo.trim().toUpperCase()) : containerNo.trim().toUpperCase(),
      containerSize: isBc25 ? (initial?.containerSize ?? containerSize) : containerSize,
      mode: isBc25 ? (initial?.mode ?? mode) : mode,
      vesselFlight: isBc25 ? (initial?.vesselFlight ?? vesselFlight.trim()) : vesselFlight.trim(),
      importerName: importerName.trim(),
      counterpartyName: isBc25 ? (initial?.counterpartyName ?? counterpartyName.trim()) : counterpartyName.trim(),
      country: isBc25 ? (initial?.country ?? country.trim()) : country.trim(),
      pol: isBc25 ? (initial?.pol ?? pol.trim()) : pol.trim(),
      pod: isBc25 ? (initial?.pod ?? pod.trim()) : pod.trim(),
      incoterm: effectiveIncoterm,
      commodity: effectiveCommodity,
      hsCode: isBc23 || isBc25 ? (initial?.hsCode ?? hsCode.trim()) : hsCode.trim(),
      packages: Math.min(100000000, Math.max(0, Math.round(initial?.packages ?? 0))),
      grossWeightKg: initial?.grossWeightKg ?? 0,
      cbm: initial?.cbm ?? 0,
      currency: isBc23 ? (initial?.currency ?? currency) : currency,
      cifValue: isBc23 ? (initial?.cifValue ?? 0) : Math.max(0, Number(cifValue) || 0),
      estimatedDutyIdr: isBc23 ? (initial?.estimatedDutyIdr ?? 0) : Math.max(0, Number(estimatedDutyIdr) || 0),
      billingCode: isBc23 ? '' : billingCode.trim(),
      billingPaid: isBc23 ? false : billingPaid,
      eta: isBc25 ? (initial?.eta ?? eta) : eta,
      dischargeDate: isBc25 ? (initial?.dischargeDate ?? dischargeDate) : dischargeDate,
      freeTimeDays: isBc25
        ? (initial?.freeTimeDays ?? 7)
        : Math.min(3650, Math.max(0, Math.round(Number(freeTimeDays) || 0))),
      sppbNpeDate,
      lane: effectiveLane,
      status: effectiveStatus,
      pic: isBc23 || isBc25 ? (initial?.pic ?? '') : pic.trim(),
      notes: notes.trim(),
      checklist: nextChecklist,
      createdAt: initial?.createdAt ?? today,
      updatedAt: today,
    };
    try {
      const res = await onSave(shipment);
      if (!res.ok) {
        setSaveError(res.error || 'Gagal menyimpan data. Pastikan Anda sudah masuk akun Google dan coba lagi.');
      }
    } catch {
      setSaveError('Terjadi kesalahan saat menyimpan data. Silakan coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="Form Shipment">
      <form className="modal" onSubmit={handleSubmit} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="surface-title" style={{ fontSize: '1.05rem' }}>
            {initial ? `Edit Shipment (${docType})` : 'Tambah Shipment PIB / PEB Baru'}
          </h2>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Tutup">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body stack-md">
          {saveError && (
            <div className="notice notice-red" role="alert">
              <span className="text-xs">{saveError}</span>
            </div>
          )}
          <div className="form-grid-3">
            <div className="field" style={{ gridColumn: 'span 2' }}>
              <label className="field-label" htmlFor="shp-project-name">Nama Project</label>
              <input
                id="shp-project-name"
                className="input"
                placeholder="mis. Impor Inverter Industri Batch 2"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="shp-project-code">Kode Project</label>
              <input
                id="shp-project-code"
                className="input mono"
                placeholder="PRJ-2026-101"
                value={projectCode}
                onChange={(e) => setProjectCode(e.target.value)}
              />
            </div>
          </div>

          <div className={isBc25 ? 'form-grid-3' : 'form-grid-4'}>
            <div className="field">
              <label className="field-label" htmlFor="shp-dir">Arah</label>
              <select
                id="shp-dir"
                className="select"
                value={direction}
                onChange={(e) => handleDirectionChange(e.target.value as ShipmentDirection)}
              >
                <option value="import">Impor</option>
                <option value="export">Ekspor</option>
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="shp-doctype">Jenis Dokumen</label>
              <select
                id="shp-doctype"
                className="select"
                value={docType}
                onChange={(e) => handleDocTypeChange(e.target.value as DocType)}
              >
                {DOC_TYPES.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="shp-status">Status</label>
              <select
                id="shp-status"
                className="select"
                value={isBc25 && status === 'DONE' ? 'RELEASED' : status}
                onChange={(e) => setStatus(e.target.value as ShipmentStatus)}
              >
                {(isBc25
                  ? SHIPMENT_STATUS_ORDER.filter((s) => s !== 'DONE')
                  : SHIPMENT_STATUS_ORDER
                ).map((s) => (
                  <option key={s} value={s}>
                    {isBc25 && s === 'RELEASED' ? 'SPPB / Selesai (Keluar TPB)' : SHIPMENT_STATUS_LABEL[s]}
                  </option>
                ))}
              </select>
            </div>
            {!isBc25 && (
              <div className="field">
                <label className="field-label" htmlFor="shp-target-closing">Target Closing</label>
                <input
                  id="shp-target-closing"
                  type="date"
                  className="input"
                  value={targetClosingDate}
                  onChange={(e) => setTargetClosingDate(e.target.value)}
                />
              </div>
            )}
          </div>

          <div className={isBc25 ? undefined : 'form-grid-2'}>
            <div className="field">
              <label className="field-label" htmlFor="shp-importer">
                {isBc25 ? 'Pemilik Barang *' : direction === 'import' ? 'Importir *' : 'Eksportir *'}
              </label>
              <input
                id="shp-importer"
                className="input"
                required
                placeholder="PT Nama Perusahaan"
                value={importerName}
                onChange={(e) => setImporterName(e.target.value)}
              />
            </div>
            {!isBc25 && (
              <div className="field">
                <label className="field-label" htmlFor="shp-counterparty">
                  {direction === 'import' ? 'Supplier / Shipper' : 'Buyer / Consignee'}
                </label>
                <input
                  id="shp-counterparty"
                  className="input"
                  placeholder="Nama supplier atau buyer luar negeri"
                  value={counterpartyName}
                  onChange={(e) => setCounterpartyName(e.target.value)}
                />
              </div>
            )}
          </div>

          {!isBc23 && !isBc25 && (
            <div className="form-grid-3">
              <div className="field" style={{ gridColumn: 'span 2' }}>
                <label className="field-label" htmlFor="shp-commodity">Uraian Komoditas *</label>
                <input
                  id="shp-commodity"
                  className="input"
                  required
                  placeholder="mis. Inverter Industri, Biji Kopi Arabika, HRC Coil"
                  value={commodity}
                  onChange={(e) => setCommodity(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="shp-hs">HS Code Utama</label>
                <input
                  id="shp-hs"
                  className="input mono"
                  placeholder="8504.40.90"
                  value={hsCode}
                  onChange={(e) => setHsCode(e.target.value)}
                />
              </div>
            </div>
          )}

          {isBc25 ? (
            <div className="form-grid-2">
              <div className="field">
                <label className="field-label" htmlFor="shp-aju">No. Aju (26 Digit CEISA)</label>
                <input
                  id="shp-aju"
                  className="input mono"
                  value={noAju}
                  onChange={(e) => setNoAju(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="shp-lane">Penjaluran BC 2.5</label>
                <select
                  id="shp-lane"
                  className="select"
                  value={lane}
                  disabled={!billingPaid}
                  onChange={(e) => setLane(e.target.value as CustomsLane)}
                >
                  {BC25_LANE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.value === 'BELUM' ? opt.label : `${opt.label} (${opt.description})`}
                    </option>
                  ))}
                </select>
                {!billingPaid && (
                  <span className="text-xs text-muted" style={{ marginTop: 2 }}>
                    Tandai Billing sudah dibayar untuk membuka SPPB / SPJK / SPJM.
                  </span>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="form-grid-3">
                <div className="field">
                  <label className="field-label" htmlFor="shp-aju">No. Aju (26 Digit CEISA)</label>
                  <input
                    id="shp-aju"
                    className="input mono"
                    value={noAju}
                    onChange={(e) => setNoAju(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="shp-bl">No. B/L / AWB</label>
                  <input
                    id="shp-bl"
                    className="input mono"
                    placeholder="COSU6391827410"
                    value={blAwb}
                    onChange={(e) => setBlAwb(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="shp-bl-date">Tgl B/L / AWB</label>
                  <input
                    id="shp-bl-date"
                    type="date"
                    className="input"
                    value={blDate}
                    onChange={(e) => setBlDate(e.target.value)}
                  />
                </div>
              </div>

              <div className={isBc23 ? 'form-grid-3' : 'form-grid-4'}>
                <div className="field">
                  <label className="field-label" htmlFor="shp-container">No. Kontainer</label>
                  <input
                    id="shp-container"
                    className="input mono"
                    placeholder="CSNU7482910"
                    value={containerNo}
                    onChange={(e) => setContainerNo(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="shp-size">Ukuran</label>
                  <select
                    id="shp-size"
                    className="select"
                    value={containerSize}
                    onChange={(e) => {
                      const v = e.target.value as ContainerSize;
                      setContainerSize(v);
                      setMode(v === 'AIR' ? 'AIR' : v === 'LCL' ? 'SEA_LCL' : 'SEA_FCL');
                    }}
                  >
                    <option value="20GP">20GP</option>
                    <option value="40GP">40GP</option>
                    <option value="40HC">40HC</option>
                    <option value="LCL">LCL</option>
                    <option value="AIR">AIR</option>
                  </select>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="shp-lane">Jalur</label>
                  {isBc23 ? (
                    <>
                      <input
                        id="shp-lane"
                        className="input"
                        value="SPPB"
                        readOnly
                        disabled
                        style={{ fontWeight: 700, color: 'var(--green-700)', background: 'var(--green-50)', borderColor: 'var(--green-100)' }}
                      />
                      <span className="text-xs text-muted" style={{ marginTop: 2 }}>
                        Terisi otomatis SPPB (langsung masuk TPB)
                      </span>
                    </>
                  ) : (
                    <select
                      id="shp-lane"
                      className="select"
                      value={lane}
                      onChange={(e) => setLane(e.target.value as CustomsLane)}
                    >
                      {(Object.keys(LANE_LABEL) as CustomsLane[]).map((l) => (
                        <option key={l} value={l}>{LANE_LABEL[l]}</option>
                      ))}
                    </select>
                  )}
                </div>
                {!isBc23 && (
                  <div className="field">
                    <label className="field-label" htmlFor="shp-pic">PIC Operasional</label>
                    <input
                      id="shp-pic"
                      className="input"
                      value={pic}
                      onChange={(e) => setPic(e.target.value)}
                    />
                  </div>
                )}
              </div>

              <div className="form-grid-4">
                <div className="field">
                  <label className="field-label" htmlFor="shp-pol">POL (Pelabuhan Muat)</label>
                  <input id="shp-pol" className="input" value={pol} onChange={(e) => setPol(e.target.value)} />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="shp-pod">POD (Pelabuhan Bongkar)</label>
                  <input id="shp-pod" className="input" value={pod} onChange={(e) => setPod(e.target.value)} />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="shp-country">Negara Asal / Tujuan</label>
                  <input id="shp-country" className="input" value={country} onChange={(e) => setCountry(e.target.value)} />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="shp-vessel">Vessel / Flight</label>
                  <input
                    id="shp-vessel"
                    className="input"
                    placeholder="COSCO HARMONY / V.042E"
                    value={vesselFlight}
                    onChange={(e) => setVesselFlight(e.target.value)}
                  />
                </div>
              </div>
            </>
          )}

          {!isBc23 && (
            <div className="form-grid-4">
              <div className="field">
                <label className="field-label" htmlFor="shp-incoterm">Incoterm</label>
                {isBc25 ? (
                  <>
                    <input
                      id="shp-incoterm"
                      className="input mono"
                      value="CIF"
                      readOnly
                      disabled
                      style={{ fontWeight: 700, color: 'var(--teal-700)', background: 'var(--teal-50)', borderColor: 'var(--teal-100)' }}
                    />
                    <span className="text-xs text-muted" style={{ marginTop: 2 }}>
                      Otomatis CIF untuk BC 2.5
                    </span>
                  </>
                ) : (
                  <select
                    id="shp-incoterm"
                    className="select"
                    value={incoterm}
                    onChange={(e) => setIncoterm(e.target.value as Incoterm)}
                  >
                    {INCOTERMS.map((inc) => (
                      <option key={inc} value={inc}>{inc}</option>
                    ))}
                  </select>
                )}
              </div>
              <div className="field">
                <label className="field-label" htmlFor="shp-currency">Valuta</label>
                <select
                  id="shp-currency"
                  className="select"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="shp-cif">Nilai CIF / Invoice</label>
                <input
                  id="shp-cif"
                  type="number"
                  step="0.01"
                  min="0"
                  className="input mono"
                  value={cifValue}
                  onChange={(e) => setCifValue(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="shp-duty">
                  {isBc25 ? 'Pungutan Aktual BC 2.5 (IDR)' : 'Est. Pungutan (IDR)'}
                </label>
                <input
                  id="shp-duty"
                  type="number"
                  min="0"
                  className="input mono"
                  value={estimatedDutyIdr}
                  onChange={(e) => setEstimatedDutyIdr(e.target.value)}
                />
              </div>
            </div>
          )}

          {isBc25 ? (
            <div className="form-grid-3">
              <div className="field">
                <label className="field-label" htmlFor="shp-sppb">Tgl SPPB / NPE</label>
                <input
                  id="shp-sppb"
                  type="date"
                  className="input"
                  value={sppbNpeDate}
                  onChange={(e) => setSppbNpeDate(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="shp-nopen">No. Daftar (Nopen)</label>
                <input id="shp-nopen" className="input mono" value={nopen} onChange={(e) => setNopen(e.target.value)} />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="shp-nopen-date">Tgl Nopen</label>
                <input
                  id="shp-nopen-date"
                  type="date"
                  className="input"
                  value={nopenDate}
                  onChange={(e) => setNopenDate(e.target.value)}
                />
              </div>
            </div>
          ) : (
            <>
              <div className="form-grid-4">
                <div className="field">
                  <label className="field-label" htmlFor="shp-eta">ETA</label>
                  <input id="shp-eta" type="date" className="input" value={eta} onChange={(e) => setEta(e.target.value)} />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="shp-discharge">Tgl Sandar / Discharge</label>
                  <input
                    id="shp-discharge"
                    type="date"
                    className="input"
                    value={dischargeDate}
                    onChange={(e) => setDischargeDate(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="shp-freetime">Free Time (hari)</label>
                  <input
                    id="shp-freetime"
                    type="number"
                    min="0"
                    className="input mono"
                    value={freeTimeDays}
                    onChange={(e) => setFreeTimeDays(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="shp-sppb">Tgl SPPB / NPE</label>
                  <input
                    id="shp-sppb"
                    type="date"
                    className="input"
                    value={sppbNpeDate}
                    onChange={(e) => setSppbNpeDate(e.target.value)}
                  />
                </div>
              </div>

              <div className={isBc23 ? 'form-grid-2' : 'form-grid-3'}>
                <div className="field">
                  <label className="field-label" htmlFor="shp-nopen">No. Daftar (Nopen)</label>
                  <input id="shp-nopen" className="input mono" value={nopen} onChange={(e) => setNopen(e.target.value)} />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="shp-nopen-date">Tgl Nopen</label>
                  <input
                    id="shp-nopen-date"
                    type="date"
                    className="input"
                    value={nopenDate}
                    onChange={(e) => setNopenDate(e.target.value)}
                  />
                </div>
                {!isBc23 && (
                  <div className="field">
                    <label className="field-label" htmlFor="shp-billing">Kode Billing DJBC</label>
                    <input
                      id="shp-billing"
                      className="input mono"
                      placeholder="82026..."
                      value={billingCode}
                      onChange={(e) => setBillingCode(e.target.value)}
                    />
                  </div>
                )}
              </div>
            </>
          )}

          {isBc25 && (
            <div className="field">
              <label className="field-label" htmlFor="shp-billing">Kode Billing DJBC</label>
              <input
                id="shp-billing"
                className="input mono"
                placeholder="82026..."
                value={billingCode}
                onChange={(e) => setBillingCode(e.target.value)}
              />
            </div>
          )}

          {isBc23 && (
            <div className={`notice ${hasInvoiceInterchange ? 'notice-teal' : 'notice-amber'}`}>
              <div className="stack-xs" style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.83rem', cursor: 'pointer', fontWeight: 600 }}>
                  <input
                    id="shp-invoice-interchange"
                    type="checkbox"
                    className="check-box"
                    style={{ marginTop: 0 }}
                    checked={hasInvoiceInterchange}
                    onChange={(e) => setHasInvoiceInterchange(e.target.checked)}
                  />
                  INVOICE INTERCHANGE sudah ada (Syarat wajib Closing)
                </label>
                <span className="text-xs text-muted">
                  Kode Billing tidak berlaku pada BC 2.3 (hanya ada di BC 2.5). Tanpa INVOICE INTERCHANGE, status tidak dapat diubah ke <strong>Closing / Selesai</strong>.
                </span>
              </div>
            </div>
          )}

          {isBc25 && (
            <div className="notice notice-teal">
              <span className="text-xs">
                <strong>Alur BC 2.5 (Keluar Barang dari TPB):</strong> Lampirkan dokumen wajib (<strong>INVPL, SC, ECOO, LS</strong>) → <strong>Sending PIB BC 2.5</strong> → muncul <strong>Kode Billing</strong> yang harus dibayarkan → setelah dibayar terbuka <strong>Penjaluran (SPPB / SPJK / SPJM)</strong>. <strong>BC 2.5 cukup sampai SPPB (tidak perlu Closing).</strong>
              </span>
            </div>
          )}

          <div className="row-between">
            {!isBc23 ? (
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.83rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  className="check-box"
                  style={{ marginTop: 0 }}
                  checked={billingPaid}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setBillingPaid(checked);
                    if (isBc25 && !checked && lane !== 'BELUM') {
                      setLane('BELUM');
                    }
                  }}
                />
                {isBc25 ? 'Billing BC 2.5 sudah dibayar / NTPN terbit (buka Penjaluran)' : 'Billing sudah dibayar / NTPN terbit'}
              </label>
            ) : (
              <span />
            )}

            {!initial && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <label className="text-xs text-muted" htmlFor="shp-tpl">Template Checklist:</label>
                <select
                  id="shp-tpl"
                  className="select select-sm"
                  style={{ width: 'auto' }}
                  value={templateId}
                  onChange={(e) => setTemplateId(e.target.value)}
                >
                  {CHECKLIST_TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="shp-notes">Catatan / Kendala</label>
            <textarea
              id="shp-notes"
              className="textarea"
              placeholder="Catatan bahandle, revisi LS, jadwal trucking, dll."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={isSubmitting}>
            Batal
          </button>
          <button
            id="btn-save-shipment"
            type="submit"
            className="btn btn-primary"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Menyimpan...' : initial ? 'Simpan Perubahan' : 'Simpan Shipment'}
          </button>
        </div>
      </form>
    </div>
  );
}

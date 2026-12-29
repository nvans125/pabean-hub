import { useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  MessageSquare,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { CustomsLane, Shipment, ShipmentStatus } from '../types/exim';
import { LANE_LABEL, SHIPMENT_STATUS_LABEL, SHIPMENT_STATUS_ORDER } from '../types/exim';
import {
  copyToClipboard,
  formatDateId,
  formatFx,
  formatIdr,
  getChecklistProgress,
  getFreeTimeStatus,
} from '../lib/format';
import { buildMissingDocsWaMessage, buildShipmentWaUpdate } from '../lib/whatsapp';
import { FreeTimeBadge, LaneBadge } from './StatusBadge';

interface ShipmentDrawerProps {
  shipment: Shipment | null;
  onClose: () => void;
  onEdit: (shipment: Shipment) => void;
  onDelete: (id: string) => Promise<boolean> | boolean | void;
  onOpenProjects?: () => void;
  onUpdateStatus: (shipment: Shipment, status: ShipmentStatus) => Promise<void> | void;
  onUpdateLane: (shipment: Shipment, lane: CustomsLane) => Promise<void> | void;
  onTogglePaid: (shipment: Shipment) => Promise<void> | void;
  onToggleChecklist: (shipmentId: string, itemId: string) => Promise<boolean> | void;
  onAddChecklistItem: (shipmentId: string, label: string, required: boolean) => Promise<boolean> | void;
  onDeleteChecklistItem?: (shipmentId: string, itemId: string) => Promise<boolean> | void;
  onNotify: (msg: string) => void;
}

export function ShipmentDrawer({
  shipment,
  onClose,
  onEdit,
  onDelete,
  onOpenProjects,
  onUpdateStatus,
  onUpdateLane,
  onTogglePaid,
  onToggleChecklist,
  onAddChecklistItem,
  onDeleteChecklistItem,
  onNotify,
}: ShipmentDrawerProps) {
  const [newDocLabel, setNewDocLabel] = useState('');
  const [newDocReq, setNewDocReq] = useState(true);

  if (!shipment) return null;

  const ft = getFreeTimeStatus(shipment);
  const progress = getChecklistProgress(shipment);
  const currentIdx = SHIPMENT_STATUS_ORDER.indexOf(shipment.status);

  const handleCopy = async (text: string, message: string) => {
    await copyToClipboard(text);
    onNotify(message);
  };

  const handleAddDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = newDocLabel.trim();
    if (!label) return;
    const ok = await onAddChecklistItem(shipment.id, label, newDocReq);
    if (ok === false) return;
    setNewDocLabel('');
    onNotify('Item checklist ditambahkan.');
  };

  return (
    <div
      className="overlay overlay-drawer"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Detail ${shipment.docType}`}
    >
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ minWidth: 0 }}>
            <div className="row-gap" style={{ marginBottom: 4 }}>
              {shipment.projectCode && (
                <span className="badge badge-slate mono">{shipment.projectCode}</span>
              )}
              <span className="badge badge-teal">{shipment.docType}</span>
              <LaneBadge lane={shipment.lane} docType={shipment.docType} />
              <FreeTimeBadge freeTime={ft} />
            </div>
            <h2 className="surface-title" style={{ fontSize: '1.1rem' }}>
              {shipment.projectName || shipment.importerName}
            </h2>
            <p className="text-xs text-muted truncate">
              {shipment.importerName} • {shipment.commodity}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Tutup panel detail"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body stack-lg">
          {/* CEISA Progress Stepper */}
          <div>
            <div className="row-between" style={{ marginBottom: 10 }}>
              <span className="text-xs font-semibold text-secondary">ALUR STATUS KEPABEANAN</span>
              <span className="text-xs text-muted">Klik tahap untuk memperbarui</span>
            </div>
            <div className="stepper">
              {(shipment.docType === 'BC 2.5'
                ? SHIPMENT_STATUS_ORDER.filter((st) => st !== 'DONE')
                : SHIPMENT_STATUS_ORDER
              ).map((st, idx) => {
                const label =
                  shipment.docType === 'BC 2.5' && st === 'RELEASED'
                    ? 'SPPB / Selesai'
                    : SHIPMENT_STATUS_LABEL[st];
                const completed =
                  shipment.docType === 'BC 2.5' && shipment.status === 'DONE'
                    ? true
                    : idx < currentIdx;
                const current =
                  shipment.docType === 'BC 2.5' && shipment.status === 'DONE'
                    ? st === 'RELEASED'
                    : idx === currentIdx;
                return (
                  <button
                    key={st}
                    type="button"
                    className={`step-node ${completed ? 'completed' : ''} ${current ? 'current' : ''}`}
                    onClick={() => onUpdateStatus(shipment, st)}
                    title={`Ubah ke: ${label}`}
                  >
                    <span className="step-circle">
                      {completed ? <Check size={12} strokeWidth={3} /> : idx + 1}
                    </span>
                    <span className="step-label">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Controls */}
          <div className={shipment.docType === 'BC 2.3' ? '' : 'form-grid-2'}>
            <div className="field">
              <label className="field-label" htmlFor="drawer-lane-select">
                {shipment.docType === 'BC 2.5' ? 'Penjaluran BC 2.5 (SPPB / SPJK / SPJM)' : 'Penetapan Jalur'}
              </label>
              <select
                id="drawer-lane-select"
                className="select select-sm"
                value={shipment.lane}
                disabled={shipment.docType === 'BC 2.5' && !shipment.billingPaid}
                onChange={(e) => onUpdateLane(shipment, e.target.value as CustomsLane)}
              >
                {shipment.docType === 'BC 2.5' ? (
                  <>
                    <option value="BELUM">Belum Penjaluran</option>
                    <option value="HIJAU">SPPB (Jalur Hijau)</option>
                    <option value="KUNING">SPJK (Jalur Kuning)</option>
                    <option value="MERAH">SPJM (Jalur Merah)</option>
                  </>
                ) : (
                  (Object.keys(LANE_LABEL) as CustomsLane[]).map((lane) => (
                    <option key={lane} value={lane}>
                      {LANE_LABEL[lane]}
                    </option>
                  ))
                )}
              </select>
              {shipment.docType === 'BC 2.5' && !shipment.billingPaid && (
                <span className="text-xs text-muted" style={{ marginTop: 2 }}>
                  Bayar Kode Billing terlebih dahulu untuk membuka Penjaluran.
                </span>
              )}
            </div>
            {shipment.docType !== 'BC 2.3' && (
              <div className="field">
                <span className="field-label">Status Kode Billing</span>
                <button
                  type="button"
                  className={`btn btn-sm ${shipment.billingPaid ? 'btn-secondary' : 'btn-teal'}`}
                  style={{ justifyContent: 'space-between' }}
                  onClick={() => onTogglePaid(shipment)}
                >
                  <span>{shipment.billingPaid ? 'Lunas (NTPN Terbit)' : 'Tandai Sudah Bayar'}</span>
                  <Check size={14} />
                </button>
              </div>
            )}
          </div>

          {/* Key Identifiers */}
          <div className="surface" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            <div className="surface-body stack-sm" style={{ padding: '14px 16px' }}>
              <div className="summary-row" style={{ padding: '5px 0' }}>
                <span className="text-muted text-xs">No. Aju (CEISA)</span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm mono"
                  style={{ height: 24, padding: '0 6px', fontSize: '0.76rem' }}
                  onClick={() => handleCopy(shipment.noAju, 'No. Aju disalin ke clipboard.')}
                >
                  {shipment.noAju || '—'}
                  {shipment.noAju && <Copy size={12} />}
                </button>
              </div>
              <div className="summary-row" style={{ padding: '5px 0' }}>
                <span className="text-muted text-xs">Nopen / Tanggal</span>
                <span className="mono text-xs font-semibold">
                  {shipment.nopen || '—'} {shipment.nopenDate ? `• ${formatDateId(shipment.nopenDate)}` : ''}
                </span>
              </div>
              <div className="summary-row" style={{ padding: '5px 0' }}>
                <span className="text-muted text-xs">B/L atau AWB</span>
                <span className="mono text-xs font-semibold">
                  {shipment.blAwb || '—'} ({formatDateId(shipment.blDate)})
                </span>
              </div>
              <div className="summary-row" style={{ padding: '5px 0' }}>
                <span className="text-muted text-xs">Kontainer &amp; Moda</span>
                <span className="mono text-xs font-semibold">
                  {shipment.containerNo || '—'} • {shipment.containerSize} • {shipment.vesselFlight || '—'}
                </span>
              </div>
              <div className="summary-row" style={{ padding: '5px 0' }}>
                <span className="text-muted text-xs">Rute &amp; Incoterm</span>
                <span className="text-xs font-semibold">
                  {shipment.pol} → {shipment.pod} ({shipment.incoterm})
                </span>
              </div>
              <div className="summary-row" style={{ padding: '5px 0' }}>
                <span className="text-muted text-xs">HS Code Utama</span>
                <span className="mono text-xs font-semibold">{shipment.hsCode || '—'}</span>
              </div>
              <div className="summary-row" style={{ padding: '5px 0' }}>
                <span className="text-muted text-xs">Nilai CIF</span>
                <span className="mono text-xs font-semibold">
                  {formatFx(shipment.cifValue, shipment.currency)}
                </span>
              </div>
              <div className="summary-row" style={{ padding: '5px 0' }}>
                <span className="text-muted text-xs">
                  {shipment.docType === 'BC 2.3' ? 'Est. Pungutan BC 2.3' : 'Est. Pungutan & Billing'}
                </span>
                <span className="mono text-xs font-semibold" style={{ textAlign: 'right' }}>
                  {shipment.estimatedDutyIdr > 0 ? formatIdr(shipment.estimatedDutyIdr) : '—'}
                  {shipment.docType === 'BC 2.3' ? (
                    <span className="text-muted" style={{ display: 'block', fontFamily: 'inherit', fontWeight: 400 }}>
                      Tanpa kode billing (hanya di BC 2.5); bisa berbeda dg BC 2.5 karena beda kurs.
                    </span>
                  ) : shipment.billingCode ? (
                    ` (${shipment.billingCode})`
                  ) : null}
                </span>
              </div>
              <div className="summary-row" style={{ padding: '5px 0' }}>
                <span className="text-muted text-xs">ETA / Discharge / SPPB</span>
                <span className="text-xs font-semibold">
                  {formatDateId(shipment.eta)} / {formatDateId(shipment.dischargeDate)} /{' '}
                  {formatDateId(shipment.sppbNpeDate)}
                </span>
              </div>
              <div className="summary-row" style={{ padding: '5px 0' }}>
                <span className="text-muted text-xs">
                  {shipment.docType === 'BC 2.3' ? 'Supplier / Shipper' : 'PIC / Counterparty'}
                </span>
                <span className="text-xs font-semibold">
                  {shipment.docType === 'BC 2.3'
                    ? shipment.counterpartyName || '—'
                    : `${shipment.pic || '—'} • ${shipment.counterpartyName || '—'}`}
                </span>
              </div>
            </div>
          </div>

          {shipment.notes && (
            <div className="notice notice-amber">
              <div>
                <div className="font-semibold text-xs" style={{ marginBottom: 2 }}>
                  Catatan Operasional
                </div>
                <p className="text-xs">{shipment.notes}</p>
              </div>
            </div>
          )}

          {/* Embedded Document Checklist */}
          <div>
            <div className="row-between" style={{ marginBottom: 8 }}>
              <div>
                <h3 className="surface-title" style={{ fontSize: '0.88rem' }}>
                  Checklist Dokumen ({progress.done}/{progress.total})
                </h3>
                <p className="text-xs text-muted">
                  {progress.missingRequired > 0
                    ? `${progress.missingRequired} dokumen wajib belum terpenuhi`
                    : 'Semua dokumen wajib sudah lengkap'}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  handleCopy(
                    buildMissingDocsWaMessage(shipment),
                    'Pesan request kekurangan dokumen siap ditempel ke WhatsApp.'
                  )
                }
              >
                <MessageSquare size={13} />
                Minta Dok (WA)
              </button>
            </div>
            <div className="progress-track" style={{ marginBottom: 10 }}>
              <div
                className={`progress-fill ${progress.pct === 100 ? 'green' : ''}`}
                style={{ width: `${progress.pct}%` }}
              />
            </div>

            <div className="surface">
              {shipment.checklist.map((item) => (
                <div
                  key={item.id}
                  className="check-row"
                  style={{ alignItems: 'center', justifyContent: 'space-between' }}
                >
                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', flex: 1, minWidth: 0 }}>
                    <input
                      type="checkbox"
                      className="check-box"
                      style={{ marginTop: 0 }}
                      checked={item.checked}
                      onChange={() => onToggleChecklist(shipment.id, item.id)}
                    />
                    <span style={{ flex: 1, fontSize: '0.82rem' }}>
                      <span
                        style={{
                          textDecoration: item.checked ? 'line-through' : 'none',
                          color: item.checked ? 'var(--text-muted)' : 'var(--text-primary)',
                        }}
                      >
                        {item.label}
                      </span>
                      {item.required && !item.checked && (
                        <span className="badge badge-red" style={{ marginLeft: 6, fontSize: '0.64rem' }}>
                          Wajib
                        </span>
                      )}
                    </span>
                  </label>
                  {onDeleteChecklistItem && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      style={{ width: 26, height: 26, flexShrink: 0 }}
                      aria-label={`Hapus ${item.label}`}
                      onClick={() => onDeleteChecklistItem(shipment.id, item.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              ))}
              <form
                onSubmit={handleAddDoc}
                style={{
                  display: 'flex',
                  gap: 8,
                  padding: '10px 12px',
                  borderTop: '1px solid var(--border-subtle)',
                  backgroundColor: 'var(--bg-subtle)',
                }}
              >
                <input
                  className="input input-sm"
                  placeholder="Tambah dokumen khusus (mis. SKI BPOM, V-Legal)..."
                  value={newDocLabel}
                  onChange={(e) => setNewDocLabel(e.target.value)}
                />
                <label
                  className="text-xs text-secondary"
                  style={{ display: 'flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}
                >
                  <input
                    type="checkbox"
                    checked={newDocReq}
                    onChange={(e) => setNewDocReq(e.target.checked)}
                  />
                  Wajib
                </label>
                <button type="submit" className="btn btn-secondary btn-sm">
                  <Plus size={14} />
                </button>
              </form>
            </div>
          </div>
        </div>

        <div className="modal-footer" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={async () => {
              const ok = await onDelete(shipment.id);
              if (ok !== false) onClose();
            }}
          >
            <Trash2 size={14} />
            Hapus
          </button>
          <div className="row-gap">
            {onOpenProjects && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  onOpenProjects();
                  onClose();
                }}
              >
                Buka Project
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                handleCopy(
                  buildShipmentWaUpdate(shipment),
                  'Ringkasan status shipment disalin (siap kirim WA).'
                )
              }
            >
              <MessageSquare size={14} />
              Salin Update WA
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => onEdit(shipment)}>
              <Edit3 size={14} />
              Edit Data
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

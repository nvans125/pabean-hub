import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  FolderPlus,
  MessageSquare,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ChecklistItem,
  DocType,
  Shipment,
} from '../types/exim';
import {
  SHIPMENT_STATUS_LABEL,
  SHIPMENT_STATUS_ORDER,
} from '../types/exim';
import { CHECKLIST_TEMPLATES, instantiateChecklist } from '../data/seedData';
import {
  addDaysIso,
  copyToClipboard,
  formatDateId,
  formatFx,
  formatIdr,
  generateId,
  getChecklistProgress,
  getFreeTimeStatus,
  getTodayIso,
} from '../lib/format';
import { buildMissingDocsWaMessage, buildShipmentWaUpdate } from '../lib/whatsapp';
import type { ShipmentWriteResult } from '../hooks/useEximStore';
import { FreeTimeBadge, LaneBadge, StatusBadge } from './StatusBadge';

interface ProjectsViewProps {
  shipments: Shipment[];
  defaultPic: string;
  isEmptyAccount: boolean;
  onSeedDemo: () => Promise<boolean> | void;
  onUpsertShipment: (shipment: Shipment) => Promise<ShipmentWriteResult>;
  onEditShipment: (shipment: Shipment) => void;
  onDeleteShipment: (id: string) => Promise<boolean> | void;
  onToggleChecklist: (shipmentId: string, itemId: string) => Promise<boolean> | void;
  onAddChecklistItem: (
    shipmentId: string,
    label: string,
    required: boolean,
    category: ChecklistItem['category']
  ) => Promise<boolean> | void;
  onDeleteChecklistItem: (shipmentId: string, itemId: string) => Promise<boolean> | void;
  onNotify: (msg: string) => void;
}

type ProjectTab = 'active' | 'ready' | 'closed' | 'all';

export function ProjectsView({
  shipments,
  defaultPic,
  isEmptyAccount,
  onSeedDemo,
  onUpsertShipment,
  onEditShipment,
  onDeleteShipment,
  onToggleChecklist,
  onAddChecklistItem,
  onDeleteChecklistItem,
  onNotify,
}: ProjectsViewProps) {
  const [tab, setTab] = useState<ProjectTab>('active');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(shipments[0]?.id ?? '');
  const [createOpen, setCreateOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Add custom PIB doc state
  const [newDocLabel, setNewDocLabel] = useState('');
  const [newDocCategory, setNewDocCategory] = useState<ChecklistItem['category']>('WAJIB');
  const [newDocRequired, setNewDocRequired] = useState(true);

  // Quick Create Project modal state
  const today = getTodayIso();
  const [prjName, setPrjName] = useState('');
  const [prjCode, setPrjCode] = useState('');
  const [importerName, setImporterName] = useState('');
  const [docType, setDocType] = useState<DocType>('PIB 2.0');
  const [targetClosingDate, setTargetClosingDate] = useState(() => addDaysIso(today, 7));
  const [pic, setPic] = useState(defaultPic);
  const [templateId, setTemplateId] = useState('tpl-bc20-umum');
  const [blAwb, setBlAwb] = useState('');
  const [containerNo, setContainerNo] = useState('');
  const [notes, setNotes] = useState('');

  const { activeList, readyList, closedList } = useMemo(() => {
    const active: Shipment[] = [];
    const ready: Shipment[] = [];
    const closed: Shipment[] = [];
    shipments.forEach((s) => {
      if (s.status === 'DONE') {
        closed.push(s);
      } else {
        active.push(s);
        const prog = getChecklistProgress(s);
        if (prog.total > 0 && prog.missingRequired === 0) {
          ready.push(s);
        }
      }
    });
    return { activeList: active, readyList: ready, closedList: closed };
  }, [shipments]);

  const filtered = useMemo(() => {
    const base =
      tab === 'ready'
        ? readyList
        : tab === 'closed'
          ? closedList
          : tab === 'all'
            ? shipments
            : activeList;
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((s) =>
      [s.projectName, s.projectCode, s.importerName, s.commodity, s.blAwb, s.containerNo, s.noAju, s.pic]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [tab, activeList, readyList, closedList, shipments, query]);

  const selected =
    shipments.find((s) => s.id === selectedId) ?? filtered[0] ?? activeList[0] ?? shipments[0] ?? null;

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!prjName.trim() || !importerName.trim()) {
      setCreateError('Nama Project dan Importir / Klien wajib diisi.');
      return;
    }
    setCreateError(null);
    setIsSubmitting(true);
    const id = generateId('shp');
    const created: Shipment = {
      id,
      projectCode:
        prjCode.trim() ||
        `PRJ-${today.slice(0, 4)}-${String(shipments.length + 101).padStart(3, '0')}`,
      projectName: prjName.trim(),
      targetClosingDate,
      closedAt: '',
      direction: docType === 'PEB 3.0' ? 'export' : 'import',
      docType,
      noAju: `000020-000000-${today.replace(/-/g, '')}-000${Math.floor(100 + Math.random() * 899)}`,
      nopen: '',
      nopenDate: '',
      blAwb: blAwb.trim(),
      blDate: today,
      containerNo: containerNo.trim().toUpperCase(),
      containerSize: '40HC',
      mode: 'SEA_FCL',
      vesselFlight: '',
      importerName: importerName.trim(),
      counterpartyName: '',
      country: '',
      pol: '',
      pod: 'Tanjung Priok, ID',
      incoterm: 'FOB',
      commodity: prjName.trim(),
      hsCode: '',
      packages: 0,
      grossWeightKg: 0,
      cbm: 0,
      currency: 'USD',
      cifValue: 0,
      estimatedDutyIdr: 0,
      billingCode: '',
      billingPaid: false,
      eta: today,
      dischargeDate: '',
      freeTimeDays: 7,
      sppbNpeDate: '',
      lane: 'BELUM',
      status: 'DRAFT',
      pic: pic.trim(),
      notes: notes.trim(),
      checklist: instantiateChecklist(templateId, 0),
      createdAt: today,
      updatedAt: today,
    };
    try {
      const res = await onUpsertShipment(created);
      if (!res.id) {
        setCreateError(
          res.error || 'Gagal menyimpan project. Pastikan Anda sudah masuk akun Google dan coba lagi.'
        );
        return;
      }
      setTab('active');
      setQuery('');
      setSelectedId(res.id);
      setCreateOpen(false);
      setPrjName('');
      setPrjCode('');
      setImporterName('');
      setBlAwb('');
      setContainerNo('');
      setNotes('');
      onNotify('Project baru dibuat lengkap dengan checklist dokumen PIB.');
    } catch {
      setCreateError('Terjadi kesalahan saat menyimpan project. Silakan coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleClosing = async (s: Shipment) => {
    const isClosed = s.status === 'DONE';
    if (!isClosed) {
      const prog = getChecklistProgress(s);
      if (
        prog.missingRequired > 0 &&
        !window.confirm(
          `Masih ada ${prog.missingRequired} dokumen wajib PIB yang belum dicentang. Tetap tutup / Closing project ini?`
        )
      ) {
        return;
      }
      const res = await onUpsertShipment({ ...s, status: 'DONE', closedAt: getTodayIso() });
      if (!res.id) return;
      setTab('closed');
      onNotify('Project ditandai Closing / Selesai.');
    } else {
      const res = await onUpsertShipment({ ...s, status: 'RELEASED', closedAt: '' });
      if (!res.id) return;
      setTab('active');
      onNotify('Project dibuka kembali.');
    }
  };

  const handleAddDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !newDocLabel.trim()) return;
    const ok = await onAddChecklistItem(selected.id, newDocLabel.trim(), newDocRequired, newDocCategory);
    if (ok === false) return;
    setNewDocLabel('');
    onNotify('Dokumen PIB ditambahkan ke checklist.');
  };

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Tracking Project &amp; Dokumen PIB</h1>
          <p className="page-subtitle">
            Pantau setiap project dari persiapan dokumen PIB hingga <strong>Closing / Selesai</strong>. Centang dokumen jika sudah diterima.
          </p>
        </div>
        <div className="page-actions">
          {isEmptyAccount && (
            <button type="button" className="btn btn-secondary" onClick={onSeedDemo}>
              Muat Data Contoh
            </button>
          )}
          <button
            id="btn-new-project"
            type="button"
            className="btn btn-primary"
            onClick={() => setCreateOpen(true)}
          >
            <FolderPlus size={15} />
            Project Baru
          </button>
        </div>
      </div>

      <div className="grid-4">
        <div className="kpi-card">
          <div className="kpi-label">Project Berjalan</div>
          <div className="kpi-value">{activeList.length}</div>
          <div className="kpi-meta">Sedang diproses sebelum closing</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Dokumen Wajib Lengkap</div>
          <div className="kpi-value" style={{ color: 'var(--teal-700)' }}>{readyList.length}</div>
          <div className="kpi-meta">Siap lanjut / siap closing</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Closing / Selesai</div>
          <div className="kpi-value" style={{ color: 'var(--green-700)' }}>{closedList.length}</div>
          <div className="kpi-meta">Total arsip project tuntas</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Project</div>
          <div className="kpi-value">{shipments.length}</div>
          <div className="kpi-meta">Aktif &amp; selesai</div>
        </div>
      </div>

      <div className="grid-overview" style={{ gridTemplateColumns: 'minmax(290px, 340px) minmax(0, 1fr)' }}>
        <section className="surface">
          <div className="surface-header" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
            <div className="tabs" style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)' }}>
              {(
                [
                  ['active', `Aktif (${activeList.length})`],
                  ['ready', `Siap (${readyList.length})`],
                  ['closed', 'Selesai'],
                  ['all', 'Semua'],
                ] as [ProjectTab, string][]
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  className={`tab-btn ${tab === k ? 'active' : ''}`}
                  style={{ textAlign: 'center', padding: '6px 4px' }}
                  onClick={() => setTab(k)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="toolbar-search" style={{ maxWidth: 'none' }}>
              <Search size={14} className="toolbar-search-icon" aria-hidden="true" />
              <input
                className="input input-sm"
                placeholder="Cari nama project, kode, B/L..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>

          <div>
            {filtered.length === 0 ? (
              <div className="empty-state" style={{ padding: '28px 16px' }}>
                <p className="text-sm">Belum ada project pada kategori ini.</p>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setCreateOpen(true)}>
                  + Buat Project
                </button>
              </div>
            ) : (
              filtered.map((s) => {
                const prog = getChecklistProgress(s);
                const isSel = selected?.id === s.id;
                const isClosed = s.status === 'DONE';
                return (
                  <div
                    key={s.id}
                    className="watch-item"
                    style={{
                      display: 'block',
                      backgroundColor: isSel ? 'var(--teal-50)' : undefined,
                    }}
                    onClick={() => setSelectedId(s.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setSelectedId(s.id);
                    }}
                  >
                    <div className="row-between" style={{ marginBottom: 3, gap: 6 }}>
                      <span className="mono text-xs text-muted">{s.projectCode || s.docType}</span>
                      {isClosed ? (
                        <span className="badge badge-green" style={{ fontSize: '0.66rem' }}>Closing</span>
                      ) : (
                        <span
                          className={`badge mono ${prog.missingRequired === 0 ? 'badge-teal' : 'badge-amber'}`}
                          style={{ fontSize: '0.66rem' }}
                        >
                          {prog.done}/{prog.total} dok
                        </span>
                      )}
                    </div>
                    <div className="font-semibold text-sm truncate">{s.projectName || s.commodity}</div>
                    <div className="text-xs text-muted truncate" style={{ marginBottom: 6 }}>
                      {s.importerName} • {s.docType}
                    </div>
                    <div className="progress-track" style={{ height: 5 }}>
                      <div
                        className={`progress-fill ${isClosed || prog.pct === 100 ? 'green' : ''}`}
                        style={{ width: `${prog.pct}%` }}
                      />
                    </div>
                    <div className="row-between text-xs text-muted" style={{ marginTop: 5 }}>
                      <span>{SHIPMENT_STATUS_LABEL[s.status]}</span>
                      {isClosed && s.closedAt ? (
                        <span>Ditutup {formatDateId(s.closedAt)}</span>
                      ) : s.targetClosingDate ? (
                        <span>Target {formatDateId(s.targetClosingDate)}</span>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {selected ? (
          <section className="surface stack-md">
            {(() => {
              const prog = getChecklistProgress(selected);
              const isClosed = selected.status === 'DONE';
              const currentIdx = SHIPMENT_STATUS_ORDER.indexOf(selected.status);
              const ft = getFreeTimeStatus(selected);
              return (
                <>
                  <div className="surface-header" style={{ flexWrap: 'wrap', alignItems: 'flex-start', gap: 12 }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="row-gap" style={{ gap: 6, marginBottom: 6 }}>
                        {selected.projectCode && (
                          <span className="badge badge-slate mono">{selected.projectCode}</span>
                        )}
                        <span className="badge badge-teal">{selected.docType}</span>
                        <LaneBadge lane={selected.lane} />
                        <StatusBadge status={selected.status} />
                        <FreeTimeBadge freeTime={ft} />
                      </div>
                      <h2 className="surface-title" style={{ fontSize: '1.2rem', lineHeight: 1.25 }}>
                        {selected.projectName || selected.commodity}
                      </h2>
                      <p className="text-xs text-muted" style={{ marginTop: 4 }}>
                        {selected.importerName}
                        {selected.blAwb ? ` • B/L: ${selected.blAwb}` : ''}
                        {selected.containerNo ? ` • ${selected.containerNo} (${selected.containerSize})` : ''}
                        {selected.pic ? ` • PIC: ${selected.pic}` : ''}
                      </p>
                    </div>
                    <div className="row-gap">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => onEditShipment(selected)}
                      >
                        Edit Project
                      </button>
                      <button
                        id="btn-close-project"
                        type="button"
                        className={`btn btn-sm ${isClosed ? 'btn-secondary' : 'btn-teal'}`}
                        onClick={() => handleToggleClosing(selected)}
                      >
                        {isClosed ? <RotateCcw size={13} /> : <CheckCircle2 size={14} />}
                        {isClosed ? 'Buka Kembali' : 'Closing / Selesai'}
                      </button>
                    </div>
                  </div>

                  <div className="surface-body stack-lg" style={{ paddingTop: 4 }}>
                    {isClosed && (
                      <div className="notice notice-teal">
                        <span>
                          <strong>Project telah Closing / Selesai</strong>
                          {selected.closedAt ? ` pada ${formatDateId(selected.closedAt)}` : ''}. Arsip dokumen PIB tetap tersimpan dan dapat dibuka kembali kapan saja.
                        </span>
                      </div>
                    )}

                    <div>
                      <div className="row-between" style={{ marginBottom: 8 }}>
                        <span className="text-xs font-semibold text-secondary">
                          TAHAPAN PROJECT HINGGA CLOSING
                        </span>
                        <span className="text-xs text-muted">
                          {selected.targetClosingDate && !isClosed
                            ? `Target Closing: ${formatDateId(selected.targetClosingDate)}`
                            : 'Klik tahap untuk memperbarui'}
                        </span>
                      </div>
                      <div className="stepper">
                        {SHIPMENT_STATUS_ORDER.map((st, idx) => {
                          const completed = idx < currentIdx;
                          const current = idx === currentIdx;
                          return (
                            <button
                              key={st}
                              type="button"
                              className={`step-node ${completed ? 'completed' : ''} ${current ? 'current' : ''}`}
                              onClick={async () => {
                                const res = await onUpsertShipment({
                                  ...selected,
                                  status: st,
                                  closedAt: st === 'DONE' ? getTodayIso() : '',
                                });
                                if (!res.id) return;
                                onNotify(
                                  st === 'DONE'
                                    ? 'Project ditandai Closing / Selesai.'
                                    : `Status diubah ke ${SHIPMENT_STATUS_LABEL[st]}.`
                                );
                              }}
                            >
                              <span className="step-circle">
                                {completed ? <Check size={12} strokeWidth={3} /> : idx + 1}
                              </span>
                              <span className="step-label">{SHIPMENT_STATUS_LABEL[st]}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="row-between" style={{ marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
                        <div>
                          <h3 className="surface-title" style={{ fontSize: '0.96rem' }}>
                            Dokumen Kelengkapan PIB{' '}
                            <span
                              className={`badge mono ${
                                prog.pct === 100
                                  ? 'badge-green'
                                  : prog.missingRequired > 0
                                    ? 'badge-amber'
                                    : 'badge-teal'
                              }`}
                              style={{ marginLeft: 6 }}
                            >
                              {prog.done}/{prog.total} ({prog.pct}%)
                            </span>
                          </h3>
                          <p className="text-xs text-muted" style={{ marginTop: 2 }}>
                            {prog.missingRequired > 0
                              ? `${prog.missingRequired} dokumen wajib belum dicentang.`
                              : 'Semua dokumen wajib sudah lengkap!'}{' '}
                            Centang langsung jika dokumen sudah ada.
                          </p>
                        </div>
                        <div className="row-gap">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={async () => {
                              await copyToClipboard(buildShipmentWaUpdate(selected));
                              onNotify('Status project disalin (format WA).');
                            }}
                          >
                            <MessageSquare size={13} />
                            Copy Status WA
                          </button>
                          <button
                            type="button"
                            className="btn btn-teal btn-sm"
                            onClick={async () => {
                              await copyToClipboard(buildMissingDocsWaMessage(selected));
                              onNotify('Pesan kekurangan dokumen disalin (format WA).');
                            }}
                          >
                            <MessageSquare size={13} />
                            Minta Kekurangan (WA)
                          </button>
                        </div>
                      </div>

                      <div className="progress-track" style={{ marginBottom: 12, height: 8 }}>
                        <div
                          className={`progress-fill ${prog.pct === 100 ? 'green' : ''}`}
                          style={{ width: `${prog.pct}%` }}
                        />
                      </div>

                      <div className="surface">
                        {selected.checklist.length === 0 ? (
                          <div className="empty-state" style={{ padding: 20 }}>
                            Belum ada item dokumen. Tambahkan di bawah.
                          </div>
                        ) : (
                          selected.checklist.map((chk) => (
                            <div
                              key={chk.id}
                              className="check-row"
                              style={{ alignItems: 'center', justifyContent: 'space-between' }}
                            >
                              <label
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 11,
                                  cursor: 'pointer',
                                  flex: 1,
                                  minWidth: 0,
                                }}
                              >
                                <input
                                  type="checkbox"
                                  className="check-box"
                                  style={{ marginTop: 0, width: 18, height: 18 }}
                                  checked={chk.checked}
                                  onChange={() => onToggleChecklist(selected.id, chk.id)}
                                />
                                <span
                                  style={{
                                    flex: 1,
                                    fontSize: '0.86rem',
                                    textDecoration: chk.checked ? 'line-through' : 'none',
                                    color: chk.checked ? 'var(--text-muted)' : 'var(--text-primary)',
                                    fontWeight: chk.checked ? 400 : 500,
                                  }}
                                >
                                  {chk.label}
                                </span>
                                <span className="row-gap" style={{ gap: 5, flexShrink: 0 }}>
                                  <span className="badge badge-slate" style={{ fontSize: '0.64rem', padding: '1px 6px' }}>
                                    {chk.category.replace('_', ' ')}
                                  </span>
                                  {chk.checked ? (
                                    <span className="badge badge-green" style={{ fontSize: '0.64rem', padding: '1px 6px' }}>
                                      Ada
                                    </span>
                                  ) : chk.required ? (
                                    <span className="badge badge-red" style={{ fontSize: '0.64rem', padding: '1px 6px' }}>
                                      Wajib
                                    </span>
                                  ) : null}
                                </span>
                              </label>
                              <button
                                type="button"
                                className="btn btn-ghost btn-icon"
                                style={{ width: 28, height: 28, flexShrink: 0 }}
                                aria-label={`Hapus ${chk.label}`}
                                onClick={() => onDeleteChecklistItem(selected.id, chk.id)}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          ))
                        )}

                        <form
                          onSubmit={handleAddDoc}
                          style={{
                            display: 'flex',
                            gap: 8,
                            padding: '12px 14px',
                            borderTop: '1px solid var(--border-subtle)',
                            backgroundColor: 'var(--bg-subtle)',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                          }}
                        >
                          <input
                            className="input input-sm"
                            style={{ flex: 1, minWidth: 200 }}
                            placeholder="Tambah dokumen PIB lain (mis. SKI BPOM, LS, Form E)..."
                            value={newDocLabel}
                            onChange={(e) => setNewDocLabel(e.target.value)}
                          />
                          <select
                            className="select select-sm"
                            style={{ width: 'auto' }}
                            value={newDocCategory}
                            onChange={(e) =>
                              setNewDocCategory(e.target.value as ChecklistItem['category'])
                            }
                          >
                            <option value="WAJIB">Dok. Wajib</option>
                            <option value="KEPABEANAN">Kepabeanan</option>
                            <option value="SKA_FTA">SKA / FTA</option>
                            <option value="LARTAS">Lartas</option>
                            <option value="LOGISTIK">Logistik</option>
                          </select>
                          <label
                            className="text-xs text-secondary"
                            style={{ display: 'flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap', cursor: 'pointer' }}
                          >
                            <input
                              type="checkbox"
                              checked={newDocRequired}
                              onChange={(e) => setNewDocRequired(e.target.checked)}
                            />
                            Wajib
                          </label>
                          <button type="submit" className="btn btn-primary btn-sm">
                            <Plus size={14} />
                            Tambah
                          </button>
                        </form>
                      </div>
                    </div>

                    {selected.notes && (
                      <div className="notice notice-amber">
                        <div>
                          <div className="font-semibold text-xs" style={{ marginBottom: 2 }}>
                            Catatan Project
                          </div>
                          <p className="text-xs">{selected.notes}</p>
                        </div>
                      </div>
                    )}

                    <div
                      className="form-grid-4"
                      style={{
                        padding: '12px 14px',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-md)',
                        backgroundColor: 'var(--bg-subtle)',
                      }}
                    >
                      <div>
                        <div className="text-xs text-muted">No. Aju (CEISA)</div>
                        <div className="mono text-xs font-semibold truncate">{selected.noAju || '—'}</div>
                      </div>
                      <div>
                        <div className="text-xs text-muted">Rute</div>
                        <div className="text-xs font-semibold truncate">
                          {selected.pol.split(',')[0] || '—'} → {selected.pod.split(',')[0] || '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-muted">Nilai CIF</div>
                        <div className="mono text-xs font-semibold">
                          {formatFx(selected.cifValue, selected.currency)}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-muted">Est. Pungutan</div>
                        <div className="mono text-xs font-semibold">
                          {selected.estimatedDutyIdr > 0 ? formatIdr(selected.estimatedDutyIdr) : '—'}
                        </div>
                      </div>
                    </div>

                    <div className="row-between" style={{ paddingTop: 4 }}>
                      <span className="text-xs text-muted">
                        Terakhir diperbarui: {formatDateId(selected.updatedAt)}
                      </span>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={async () => {
                          if (window.confirm('Hapus project ini beserta seluruh checklist dokumen PIB-nya?')) {
                            const ok = await onDeleteShipment(selected.id);
                            if (ok === false) return;
                            onNotify('Project dihapus.');
                          }
                        }}
                      >
                        <Trash2 size={13} />
                        Hapus Project
                      </button>
                    </div>
                  </div>
                </>
              );
            })()}
          </section>
        ) : (
          <section className="surface empty-state">
            <p className="text-sm">
              Pilih atau buat project baru untuk mulai tracking kelengkapan dokumen PIB hingga closing.
            </p>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setCreateOpen(true)}>
              + Project Baru
            </button>
          </section>
        )}
      </div>

      {createOpen && (
        <div
          className="overlay"
          onClick={() => {
            if (!isSubmitting) {
              setCreateError(null);
              setCreateOpen(false);
            }
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Buat Project Baru"
        >
          <form
            className="modal"
            style={{ maxWidth: 600 }}
            onSubmit={handleCreateProject}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h2 className="surface-title" style={{ fontSize: '1.05rem' }}>Buat Project Baru</h2>
                <p className="text-xs text-muted">
                  Checklist dokumen kelengkapan PIB akan langsung dibuat otomatis.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                disabled={isSubmitting}
                onClick={() => {
                  setCreateError(null);
                  setCreateOpen(false);
                }}
                aria-label="Tutup"
              >
                <X size={18} />
              </button>
            </div>
            <div className="modal-body stack-md">
              {createError && (
                <div className="notice notice-red" role="alert">
                  <span className="text-xs">{createError}</span>
                </div>
              )}
              <div className="field">
                <label className="field-label" htmlFor="new-prj-name">Nama Project *</label>
                <input
                  id="new-prj-name"
                  className="input"
                  required
                  maxLength={200}
                  placeholder="mis. Impor Mesin CNC Cikarang Batch 2"
                  value={prjName}
                  onChange={(e) => setPrjName(e.target.value)}
                />
              </div>
              <div className="form-grid-2">
                <div className="field">
                  <label className="field-label" htmlFor="new-prj-imp">Importir / Klien *</label>
                  <input
                    id="new-prj-imp"
                    className="input"
                    required
                    maxLength={200}
                    placeholder="PT Nama Perusahaan"
                    value={importerName}
                    onChange={(e) => setImporterName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="new-prj-code">Kode Project (Opsional)</label>
                  <input
                    id="new-prj-code"
                    className="input mono"
                    maxLength={40}
                    placeholder="Otomatis jika dikosongkan"
                    value={prjCode}
                    onChange={(e) => setPrjCode(e.target.value)}
                  />
                </div>
              </div>
              <div className="form-grid-3">
                <div className="field">
                  <label className="field-label">Jenis Dokumen</label>
                  <select
                    className="select"
                    value={docType}
                    onChange={(e) => setDocType(e.target.value as DocType)}
                  >
                    <option value="PIB 2.0">PIB 2.0</option>
                    <option value="BC 2.3">BC 2.3</option>
                    <option value="BC 1.6">BC 1.6</option>
                    <option value="PEB 3.0">PEB 3.0</option>
                    <option value="BC 2.5">BC 2.5</option>
                    <option value="BC 4.0">BC 4.0</option>
                  </select>
                </div>
                <div className="field">
                  <label className="field-label">Target Closing</label>
                  <input
                    type="date"
                    className="input"
                    value={targetClosingDate}
                    onChange={(e) => setTargetClosingDate(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="field-label">PIC</label>
                  <input
                    className="input"
                    maxLength={100}
                    placeholder="Nama PIC"
                    value={pic}
                    onChange={(e) => setPic(e.target.value)}
                  />
                </div>
              </div>
              <div className="field">
                <label className="field-label">Template Kelengkapan Dokumen PIB</label>
                <select
                  className="select"
                  value={templateId}
                  onChange={(e) => setTemplateId(e.target.value)}
                >
                  {CHECKLIST_TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.items.length} dok)
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-grid-2">
                <div className="field">
                  <label className="field-label">No. B/L / AWB (Opsional)</label>
                  <input
                    className="input mono"
                    maxLength={80}
                    value={blAwb}
                    onChange={(e) => setBlAwb(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="field-label">No. Kontainer (Opsional)</label>
                  <input
                    className="input mono"
                    maxLength={40}
                    value={containerNo}
                    onChange={(e) => setContainerNo(e.target.value)}
                  />
                </div>
              </div>
              <div className="field">
                <label className="field-label">Catatan Awal</label>
                <textarea
                  className="textarea"
                  maxLength={2000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={isSubmitting}
                onClick={() => {
                  setCreateError(null);
                  setCreateOpen(false);
                }}
              >
                Batal
              </button>
              <button
                id="btn-submit-project"
                type="submit"
                className="btn btn-primary"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Menyimpan...' : 'Simpan & Mulai Tracking'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

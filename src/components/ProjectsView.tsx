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
  Shipment,
} from '../types/exim';
import {
  COMPANIES,
  COMPANY_BY_CODE,
  type CompanyCode,
  type ProjectOptionCode,
  canCloseShipment,
  detectCompanyCode,
  getDisplayDocType,
  getOptionSpec,
  getProjectOptionLabel,
  getStageShortLabel,
  getWorkflowSteps,
  hasCheckedInvoiceInterchange,
  isAutoFilledDoc,
  isBc25Active,
  optionsForCompany,
} from '../lib/companyRules';
import {
  addDaysIso,
  copyToClipboard,
  daysDiffFromToday,
  formatDateId,
  formatFx,
  formatIdr,
  generateId,
  getChecklistProgress,
  getTodayIso,
} from '../lib/format';
import { buildMissingDocsWaMessage, buildShipmentWaUpdate } from '../lib/whatsapp';
import type { ShipmentWriteResult } from '../hooks/useEximStore';
import { LaneBadge } from './StatusBadge';

interface ProjectsViewProps {
  shipments: Shipment[];
  initialCompanyFilter?: CompanyCode | '';
  initialSelectedId?: string;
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

type ProjectTab = 'active' | 'missing' | 'closed' | 'all';

export function ProjectsView({
  shipments,
  initialCompanyFilter = '',
  initialSelectedId = '',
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
  const [companyFilter, setCompanyFilter] = useState<CompanyCode | ''>(initialCompanyFilter);
  const [tab, setTab] = useState<ProjectTab>('active');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(initialSelectedId || shipments[0]?.id || '');
  const [createOpen, setCreateOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Add custom doc state
  const [newDocLabel, setNewDocLabel] = useState('');
  const [newDocCategory, setNewDocCategory] = useState<ChecklistItem['category']>('WAJIB');
  const [newDocRequired, setNewDocRequired] = useState(true);

  // New Project modal state
  const today = getTodayIso();
  const [npCompany, setNpCompany] = useState<CompanyCode>(initialCompanyFilter || 'AA');
  const [npOption, setNpOption] = useState<ProjectOptionCode>(
    optionsForCompany(initialCompanyFilter || 'AA')[0].code
  );
  const [npHasBc25, setNpHasBc25] = useState(false);
  const [npSkRef, setNpSkRef] = useState('');
  const [npNeedsLartasDi, setNpNeedsLartasDi] = useState(false);
  const [prjName, setPrjName] = useState('');
  const [prjCode, setPrjCode] = useState('');
  const [etaDate, setEtaDate] = useState(() => addDaysIso(today, 5));
  const [targetClosingDate, setTargetClosingDate] = useState(() => addDaysIso(today, 10));
  const [vesselName, setVesselName] = useState('');
  const [blAwb, setBlAwb] = useState('');
  const [containerNo, setContainerNo] = useState('');
  const [notes, setNotes] = useState('');

  const handleChangeCompanyInModal = (next: CompanyCode) => {
    setNpCompany(next);
    const firstOpt = optionsForCompany(next)[0];
    if (firstOpt) setNpOption(firstOpt.code);
  };

  const currentOptSpec = getOptionSpec(npOption);
  const previewDocs = useMemo(
    () =>
      currentOptSpec.buildDocs({
        hasBc25: npHasBc25,
        needsLartasDi: npNeedsLartasDi,
        skRef: npSkRef,
      }),
    [currentOptSpec, npHasBc25, npNeedsLartasDi, npSkRef]
  );

  const byCompany = useMemo(() => {
    if (!companyFilter) return shipments;
    return shipments.filter((s) => detectCompanyCode(s) === companyFilter);
  }, [shipments, companyFilter]);

  const { activeList, missingList, closedList } = useMemo(() => {
    const active: Shipment[] = [];
    const missing: Shipment[] = [];
    const closed: Shipment[] = [];
    byCompany.forEach((s) => {
      if (s.status === 'DONE') {
        closed.push(s);
      } else {
        active.push(s);
        if (getChecklistProgress(s).missingRequired > 0) missing.push(s);
      }
    });
    return { activeList: active, missingList: missing, closedList: closed };
  }, [byCompany]);

  const filtered = useMemo(() => {
    const base =
      tab === 'missing'
        ? missingList
        : tab === 'closed'
          ? closedList
          : tab === 'all'
            ? byCompany
            : activeList;
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((s) =>
      [s.projectName, s.projectCode, s.importerName, s.commodity, s.blAwb, s.containerNo, s.noAju, s.vesselFlight]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [tab, activeList, missingList, closedList, byCompany, query]);

  const selected =
    shipments.find((s) => s.id === selectedId) ?? filtered[0] ?? activeList[0] ?? byCompany[0] ?? null;

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!prjName.trim()) {
      setCreateError('Nama Project wajib diisi.');
      return;
    }
    setCreateError(null);
    setIsSubmitting(true);
    const company = COMPANY_BY_CODE[npCompany];
    const opt = getOptionSpec(npOption);
    const countForCo = shipments.filter((s) => detectCompanyCode(s) === npCompany).length;
    const id = generateId('shp');
    const created: Shipment = {
      id,
      projectCode:
        prjCode.trim() ||
        `${npCompany}-${today.slice(0, 4)}-${String(countForCo + 1).padStart(3, '0')}`,
      projectName: prjName.trim(),
      targetClosingDate,
      closedAt: '',
      direction: 'import',
      docType: opt.storageDocType,
      noAju: `${npCompany === 'AA' ? '000023' : '000020'}-000000-${today.replace(/-/g, '')}-${String(
        Math.floor(100000 + Math.random() * 899999)
      )}`,
      nopen: '',
      nopenDate: '',
      blAwb: blAwb.trim(),
      blDate: '',
      containerNo: containerNo.trim().toUpperCase(),
      containerSize: '40HC',
      mode: 'SEA_FCL',
      vesselFlight: vesselName.trim(),
      importerName: company.name,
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
      eta: etaDate,
      dischargeDate: '',
      freeTimeDays: 7,
      sppbNpeDate: '',
      lane: 'BELUM',
      status: 'DRAFT',
      pic: '',
      notes: notes.trim(),
      checklist: opt.buildDocs({
        hasBc25: npCompany === 'AA' && npHasBc25,
        needsLartasDi: npCompany === 'SIM' && npNeedsLartasDi,
        skRef: npSkRef,
      }),
      createdAt: today,
      updatedAt: today,
    };

    try {
      const res = await onUpsertShipment(created);
      if (!res.id) {
        setCreateError(
          res.error || 'Gagal menyimpan project. Pastikan Anda sudah masuk akun Google untuk menyimpan data.'
        );
        return;
      }
      setCompanyFilter('');
      setTab('active');
      setQuery('');
      setSelectedId(res.id);
      setCreateOpen(false);
      setPrjName('');
      setPrjCode('');
      setVesselName('');
      setBlAwb('');
      setContainerNo('');
      setNpHasBc25(false);
      setNpSkRef('');
      setNpNeedsLartasDi(false);
      setNotes('');
      onNotify(`Project ${company.name} dibuat dengan checklist otomatis.`);
    } catch {
      setCreateError('Terjadi kesalahan saat menyimpan project.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleClosing = async (s: Shipment) => {
    const isClosed = s.status === 'DONE';
    if (!isClosed) {
      const closeCheck = canCloseShipment(s);
      if (!closeCheck.allowed) {
        onNotify(closeCheck.reason || 'INVOICE INTERCHANGE belum ada. Tidak bisa Closing.');
        return;
      }
      const prog = getChecklistProgress(s);
      if (
        prog.missingRequired > 0 &&
        !window.confirm(
          `PERINGATAN: Masih ada ${prog.missingRequired} dokumen wajib yang belum dicentang! Tetap tandai Closing / Selesai?`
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

  const handleToggleBc25 = async (s: Shipment) => {
    const current = isBc25Active(s);
    const next = !current;
    const hasLs = s.checklist.some((c) => c.id === 'doc-LS');
    const nextChecklist = hasLs
      ? s.checklist.map((c) =>
          c.id === 'doc-LS'
            ? {
                ...c,
                required: next,
                note: next ? 'BC 2.5 Aktif' : 'Nonaktif (aktifkan jika ada BC 2.5)',
              }
            : c
        )
      : [
          ...s.checklist,
          {
            id: 'doc-LS',
            label: 'LS (Laporan Surveyor — untuk BC 2.5)',
            category: 'LARTAS' as const,
            required: next,
            checked: false,
            note: next ? 'BC 2.5 Aktif' : 'Nonaktif',
          },
        ];
    const res = await onUpsertShipment({ ...s, checklist: nextChecklist });
    if (res.id) {
      onNotify(next ? 'Lanjutan BC 2.5 diaktifkan (dokumen LS menjadi wajib).' : 'BC 2.5 dinonaktifkan.');
    }
  };

  const handleToggleLartasDi = async (s: Shipment, item: ChecklistItem) => {
    const nextRequired = !item.required;
    const nextChecklist = s.checklist.map((c) =>
      c.id === item.id
        ? {
            ...c,
            required: nextRequired,
            note: nextRequired ? 'Dibutuhkan' : 'Opsional (tidak dibutuhkan)',
          }
        : c
    );
    const res = await onUpsertShipment({ ...s, checklist: nextChecklist });
    if (res.id) {
      onNotify(nextRequired ? 'LARTAS DI ditandai Dibutuhkan (Wajib).' : 'LARTAS DI ditandai Opsional.');
    }
  };

  const handleAddDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !newDocLabel.trim()) return;
    const ok = await onAddChecklistItem(selected.id, newDocLabel.trim(), newDocRequired, newDocCategory);
    if (ok === false) return;
    setNewDocLabel('');
    onNotify('Dokumen ditambahkan ke checklist.');
  };

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">
            {companyFilter ? COMPANY_BY_CODE[companyFilter].name : 'Project Impor (AA, AMA, SIM)'}
          </h1>
          <p className="page-subtitle">
            Urutan 1 project lengkap dari awal persiapan dokumen, ETA kapal, hingga <strong>Closing / Selesai</strong>.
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
            onClick={() => {
              if (companyFilter) handleChangeCompanyInModal(companyFilter);
              setCreateOpen(true);
            }}
          >
            <FolderPlus size={15} aria-hidden="true" />
            Project Baru
          </button>
        </div>
      </div>

      {/* Company & Status Filters */}
      <div className="surface" style={{ padding: '10px 14px', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div className="row-gap" style={{ flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn btn-sm ${companyFilter === '' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setCompanyFilter('')}
          >
            Semua PT
          </button>
          {COMPANIES.map((c) => (
            <button
              key={c.code}
              type="button"
              className={`btn btn-sm ${companyFilter === c.code ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setCompanyFilter(c.code)}
            >
              {c.code}
            </button>
          ))}
          <span style={{ width: 1, height: 20, background: 'var(--border-subtle)', margin: '0 4px' }} />
          {(
            [
              ['active', `Aktif (${activeList.length})`],
              ['missing', `Kurang Dok (${missingList.length})`],
              ['closed', `Closing (${closedList.length})`],
              ['all', `Semua (${byCompany.length})`],
            ] as [ProjectTab, string][]
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              className={`btn btn-sm ${tab === k ? 'btn-teal' : 'btn-ghost'}`}
              onClick={() => setTab(k)}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative', minWidth: 220 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: 9, color: 'var(--text-muted)' }} />
          <input
            className="input input-sm"
            style={{ paddingLeft: 30 }}
            placeholder="Cari project, B/L, kontainer..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Split List + Detail */}
      <div className="projects-split">
        <section className="surface" style={{ overflow: 'hidden' }}>
          <div className="surface-header" style={{ padding: '10px 14px' }}>
            <span className="text-xs font-semibold text-secondary">Daftar Project</span>
            <span className="mono text-xs text-muted">{filtered.length}</span>
          </div>
          {filtered.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center' }} className="text-xs text-muted">
              Belum ada project pada filter ini.
            </div>
          ) : (
            <div>
              {filtered.map((p) => {
                const prog = getChecklistProgress(p);
                const isSel = selected?.id === p.id;
                const isClosed = p.status === 'DONE';
                const etaDays = p.eta ? daysDiffFromToday(p.eta) : null;
                const optLbl = getProjectOptionLabel(p);
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={`project-list-row ${isSel ? 'active' : ''}`}
                    onClick={() => setSelectedId(p.id)}
                  >
                    <div className="row-between" style={{ marginBottom: 4 }}>
                      <span className="mono text-xs text-muted">
                        {p.projectCode} • {getDisplayDocType(p)}
                      </span>
                      {isClosed && prog.missingRequired === 0 ? (
                        <span className="badge badge-green">Closing</span>
                      ) : isClosed && prog.missingRequired > 0 ? (
                        <span className="badge badge-red">Kurang {prog.missingRequired}</span>
                      ) : (
                        <span className={`badge mono ${prog.missingRequired === 0 ? 'badge-green' : 'badge-amber'}`}>
                          {prog.done}/{prog.total}
                        </span>
                      )}
                    </div>
                    <div style={{ fontWeight: 600, fontSize: 13, textAlign: 'left' }} className="truncate">
                      {p.projectName}
                    </div>
                    <div className="text-xs text-secondary truncate" style={{ textAlign: 'left', marginBottom: 6 }}>
                      {p.importerName}
                      {optLbl ? ` • ${optLbl}` : ''}
                    </div>
                    <div className="progress-track" style={{ height: 5, marginBottom: 5 }}>
                      <div
                        className="progress-fill"
                        style={{
                          width: `${prog.pct}%`,
                          background: prog.missingRequired === 0 ? 'var(--green-600)' : 'var(--teal-600)',
                        }}
                      />
                    </div>
                    <div className="row-between text-xs text-muted">
                      <span>{getStageShortLabel(p)}</span>
                      {!isClosed && p.eta && !p.dischargeDate && etaDays !== null && (
                        <span
                          style={{
                            color: etaDays <= 0 ? 'var(--red-700)' : etaDays <= 3 ? 'var(--amber-700)' : undefined,
                            fontWeight: etaDays <= 3 ? 600 : 400,
                          }}
                        >
                          ETA: {etaDays < 0 ? `Lewat ${Math.abs(etaDays)}h` : etaDays === 0 ? 'Hari ini' : `H-${etaDays}`}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Project Detail */}
        {selected ? (
          <section className="surface" style={{ padding: 20 }}>
            {(() => {
              const prog = getChecklistProgress(selected);
              const co = detectCompanyCode(selected);
              const steps = getWorkflowSteps(co);
              const activeIdx = steps.findIndex((st) => st.status === selected.status);
              const isClosed = selected.status === 'DONE';
              const etaDays = selected.eta ? daysDiffFromToday(selected.eta) : null;
              const optLbl = getProjectOptionLabel(selected);
              const bc25On = co === 'AA' && isBc25Active(selected);

              return (
                <div className="stack-md">
                  {/* Header */}
                  <div className="row-between" style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, paddingBottom: 14, borderBottom: '1px solid var(--border-subtle)' }}>
                    <div style={{ minWidth: 0 }}>
                      <div className="row-gap" style={{ flexWrap: 'wrap', marginBottom: 6 }}>
                        <span className="badge badge-neutral mono">{selected.projectCode}</span>
                        <span className="badge badge-blue">{getDisplayDocType(selected)}</span>
                        {optLbl && <span className="badge badge-teal">{optLbl}</span>}
                        {co === 'AA' && bc25On && <span className="badge badge-amber">BC 2.5 Aktif (LS Wajib)</span>}
                        <LaneBadge lane={selected.lane} />
                      </div>
                      <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 2 }}>{selected.projectName}</h2>
                      <div className="text-xs text-secondary">
                        {selected.importerName}
                        {selected.blAwb ? ` • B/L: ${selected.blAwb}` : ''}
                        {selected.containerNo ? ` • ${selected.containerNo}` : ''}
                      </div>
                    </div>
                    <div className="row-gap">
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => onEditShipment(selected)}>
                        Edit Detail
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${isClosed ? 'btn-secondary' : 'btn-teal'}`}
                        onClick={() => handleToggleClosing(selected)}
                      >
                        {isClosed ? <RotateCcw size={14} /> : <CheckCircle2 size={14} />}
                        {isClosed ? 'Buka Kembali' : 'Closing / Selesai'}
                      </button>
                    </div>
                  </div>

                  {/* Alerts */}
                  {selected.docType === 'BC 2.3' && !isClosed && !hasCheckedInvoiceInterchange(selected.checklist) && (
                    <div className="notice notice-amber">
                      <span className="text-xs">
                        <strong>Syarat Closing BC 2.3:</strong> Dokumen <strong>INVOICE INTERCHANGE</strong> belum ada / belum dicentang. Project belum bisa ditandai <strong>Closing / Selesai</strong>.
                      </span>
                    </div>
                  )}
                  {isClosed && prog.missingRequired > 0 && (
                    <div className="notice notice-red">
                      <span className="text-xs">
                        <strong>Reminder Kurang Dokumen Saat Closing:</strong> Masih ada {prog.missingRequired} dokumen wajib yang belum dicentang.
                      </span>
                    </div>
                  )}
                  {!isClosed && selected.eta && !selected.dischargeDate && etaDays !== null && etaDays <= 7 && (
                    <div className={`notice ${etaDays <= 0 ? 'notice-red' : 'notice-amber'}`}>
                      <span className="text-xs">
                        <strong>Reminder ETA / Kapal Datang:</strong>{' '}
                        {etaDays < 0
                          ? `Melewati ETA ${Math.abs(etaDays)} hari`
                          : etaDays === 0
                            ? 'Kapal tiba HARI INI'
                            : `Kapal tiba dalam ${etaDays} hari`}{' '}
                        ({formatDateId(selected.eta)}{selected.vesselFlight ? ` — ${selected.vesselFlight}` : ''}).
                      </span>
                    </div>
                  )}

                  {/* 6-Step Sequential Flow */}
                  <div>
                    <div className="row-between" style={{ marginBottom: 6 }}>
                      <span className="text-xs font-semibold text-secondary" style={{ textTransform: 'uppercase' }}>
                        Urutan Project (Awal → Closing)
                      </span>
                      <span className="text-xs text-muted">Klik tahap untuk memperbarui</span>
                    </div>
                    <div className="pipeline-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))' }}>
                      {steps.map((st, idx) => {
                        const isDone = activeIdx >= 0 && idx < activeIdx;
                        const isCur = st.status === selected.status;
                        return (
                          <button
                            key={st.status}
                            type="button"
                            className={`pipeline-step ${isDone ? 'done' : ''} ${isCur ? 'current' : ''}`}
                            onClick={async () => {
                              if (st.status === 'DONE') {
                                await handleToggleClosing(selected);
                                return;
                              }
                              const res = await onUpsertShipment({ ...selected, status: st.status, closedAt: '' });
                              if (res.id) onNotify(`Tahap diperbarui ke: ${st.label}`);
                            }}
                          >
                            <span>{st.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* AA Special BC 2.5 Panel */}
                  {co === 'AA' && (
                    <div className="notice notice-teal" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
                      <div className="text-xs">
                        <strong>Lanjutan BC 2.5 (PT. Artha Adipersada):</strong>{' '}
                        {bc25On
                          ? 'Aktif — dokumen LS (Laporan Surveyor) & kode billing berlaku pada tahap BC 2.5 (nilai pungutan dapat berbeda dari BC 2.3 karena kurs).'
                          : 'Belum diaktifkan. Aktifkan saat project BC 2.3 lanjut ke BC 2.5 (kode billing & pungutan aktual dihitung di BC 2.5).'}
                      </div>
                      <button
                        type="button"
                        className={`btn btn-sm ${bc25On ? 'btn-secondary' : 'btn-primary'}`}
                        onClick={() => handleToggleBc25(selected)}
                      >
                        {bc25On ? 'Nonaktifkan BC 2.5' : 'Aktifkan BC 2.5 (LS)'}
                      </button>
                    </div>
                  )}

                  {/* Checklist */}
                  <div>
                    <div className="row-between" style={{ marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 14 }} className="row-gap">
                          <span>Dokumen Kelengkapan</span>
                          <span className={`badge mono ${prog.missingRequired === 0 ? 'badge-green' : 'badge-amber'}`}>
                            {prog.done}/{prog.total} ({prog.pct}%)
                          </span>
                        </div>
                        <div className="text-xs text-muted">
                          {prog.missingRequired > 0
                            ? `${prog.missingRequired} dokumen wajib belum lengkap.`
                            : 'Semua dokumen wajib sudah lengkap!'}
                        </div>
                      </div>
                      <div className="row-gap">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={async () => {
                            await copyToClipboard(buildShipmentWaUpdate(selected));
                            onNotify('Ringkasan project disalin untuk WhatsApp.');
                          }}
                        >
                          <MessageSquare size={13} /> Status WA
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={async () => {
                            await copyToClipboard(buildMissingDocsWaMessage(selected));
                            onNotify('Daftar kekurangan dokumen disalin untuk WhatsApp.');
                          }}
                        >
                          Minta Dok.
                        </button>
                      </div>
                    </div>

                    <div className="progress-track" style={{ marginBottom: 10 }}>
                      <div
                        className="progress-fill"
                        style={{
                          width: `${prog.pct}%`,
                          background: prog.missingRequired === 0 ? 'var(--green-600)' : 'var(--teal-600)',
                        }}
                      />
                    </div>

                    <div className="surface" style={{ overflow: 'hidden' }}>
                      {selected.checklist.map((item) => {
                        const auto = isAutoFilledDoc(item);
                        const isLartasDi = item.id === 'doc-LARTAS_DI' || /lartas\s*di/i.test(item.label);
                        const isLs = item.id === 'doc-LS';
                        const isInactive = !item.required && (isLs || isLartasDi);
                        return (
                          <div
                            key={item.id}
                            className="checklist-row"
                            style={{ opacity: isInactive ? 0.65 : 1, justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}
                          >
                            <div className="row-gap" style={{ flex: 1, minWidth: 200 }}>
                              <button
                                type="button"
                                className={`check-box ${item.checked ? 'checked' : ''}`}
                                disabled={isInactive}
                                onClick={() => onToggleChecklist(selected.id, item.id)}
                                aria-label={`Centang ${item.label}`}
                              >
                                {item.checked && <Check size={12} />}
                              </button>
                              <div style={{ minWidth: 0 }}>
                                <div
                                  style={{
                                    fontSize: 13,
                                    fontWeight: 500,
                                    textDecoration: item.checked ? 'line-through' : undefined,
                                    color: item.checked ? 'var(--text-muted)' : 'var(--text-primary)',
                                  }}
                                >
                                  {item.label}
                                </div>
                                <div className="row-gap" style={{ marginTop: 2, flexWrap: 'wrap' }}>
                                  {auto && <span className="badge badge-green">Otomatis Terisi</span>}
                                  {isLs && <span className="badge badge-blue">BC 2.5</span>}
                                  {isInactive ? (
                                    <span className="badge badge-neutral">Tidak Dibutuhkan</span>
                                  ) : item.checked ? (
                                    <span className="badge badge-green">Ada</span>
                                  ) : item.required ? (
                                    <span className="badge badge-red">Wajib</span>
                                  ) : (
                                    <span className="badge badge-neutral">Opsional</span>
                                  )}
                                  {item.note && <span className="text-xs text-muted">{item.note}</span>}
                                </div>
                              </div>
                            </div>

                            <div className="row-gap">
                              {isLartasDi && (
                                <button
                                  type="button"
                                  className={`btn btn-sm ${item.required ? 'btn-teal' : 'btn-secondary'}`}
                                  onClick={() => handleToggleLartasDi(selected, item)}
                                >
                                  {item.required ? 'Dibutuhkan: Ya' : 'Aktifkan DI'}
                                </button>
                              )}
                              {!auto && !item.id.startsWith('doc-') && (
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm"
                                  onClick={() => onDeleteChecklistItem(selected.id, item.id)}
                                  aria-label="Hapus dokumen"
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}

                      <form
                        onSubmit={handleAddDoc}
                        style={{
                          padding: '10px 12px',
                          background: 'var(--bg-subtle)',
                          borderTop: '1px solid var(--border-subtle)',
                          display: 'flex',
                          gap: 8,
                          flexWrap: 'wrap',
                        }}
                      >
                        <input
                          className="input input-sm"
                          style={{ flex: 1, minWidth: 180 }}
                          placeholder="Tambah dokumen tambahan lain..."
                          value={newDocLabel}
                          onChange={(e) => setNewDocLabel(e.target.value)}
                        />
                        <select
                          className="select select-sm"
                          style={{ width: 'auto' }}
                          value={newDocCategory}
                          onChange={(e) => setNewDocCategory(e.target.value as ChecklistItem['category'])}
                        >
                          <option value="WAJIB">Dok. Wajib</option>
                          <option value="KEPABEANAN">Kepabeanan</option>
                          <option value="SKA_FTA">SKA / FTA</option>
                          <option value="LARTAS">Lartas</option>
                          <option value="LOGISTIK">Logistik</option>
                        </select>
                        <label className="text-xs text-secondary row-gap" style={{ cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={newDocRequired}
                            onChange={(e) => setNewDocRequired(e.target.checked)}
                          />
                          Wajib
                        </label>
                        <button type="submit" className="btn btn-primary btn-sm">
                          <Plus size={14} /> Tambah
                        </button>
                      </form>
                    </div>
                  </div>

                  {selected.notes && (
                    <div className="notice notice-amber">
                      <span className="text-xs"><strong>Catatan:</strong> {selected.notes}</span>
                    </div>
                  )}

                  <div className="form-grid-4" style={{ padding: '12px 14px', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', background: 'var(--bg-subtle)' }}>
                    <div>
                      <div className="text-xs text-muted">ETA Kapal</div>
                      <div className="text-xs font-semibold">{formatDateId(selected.eta)}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted">Target Closing</div>
                      <div className="text-xs font-semibold">{formatDateId(selected.targetClosingDate)}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted">Nilai CIF</div>
                      <div className="mono text-xs font-semibold">{formatFx(selected.cifValue, selected.currency)}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted">
                        {selected.docType === 'BC 2.3' ? 'Est. Pungutan BC 2.3' : 'Est. Pungutan'}
                      </div>
                      <div className="mono text-xs font-semibold">
                        {selected.estimatedDutyIdr > 0 ? formatIdr(selected.estimatedDutyIdr) : '—'}
                      </div>
                      {selected.docType === 'BC 2.3' && (
                        <div className="text-xs text-muted" style={{ fontSize: 10 }}>
                          Bisa beda dg BC 2.5 (beda kurs)
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="row-between">
                    <span className="text-xs text-muted">Diperbarui: {formatDateId(selected.updatedAt)}</span>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={async () => {
                        if (window.confirm('Hapus project ini beserta seluruh dokumennya?')) {
                          const ok = await onDeleteShipment(selected.id);
                          if (ok === false) return;
                          onNotify('Project dihapus.');
                        }
                      }}
                    >
                      <Trash2 size={13} /> Hapus Project
                    </button>
                  </div>
                </div>
              );
            })()}
          </section>
        ) : (
          <section className="surface empty-state">
            <p className="text-sm">Pilih project atau buat project baru untuk mulai tracking sampai closing.</p>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setCreateOpen(true)}>
              + Project Baru
            </button>
          </section>
        )}
      </div>

      {/* Create New Project Modal */}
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
          aria-label="Buat Project Impor Baru"
        >
          <form
            className="modal"
            style={{ maxWidth: 640 }}
            onSubmit={handleCreateProject}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h2 className="surface-title" style={{ fontSize: '1.05rem' }}>Tambah Project Impor Baru</h2>
                <p className="text-xs text-muted">
                  Dokumen kelengkapan otomatis dibuat sesuai Perusahaan &amp; Opsi Project.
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

              <div className="form-grid-2">
                <div className="field">
                  <label className="field-label" htmlFor="np-company">Perusahaan (Importir) *</label>
                  <select
                    id="np-company"
                    className="select"
                    value={npCompany}
                    onChange={(e) => handleChangeCompanyInModal(e.target.value as CompanyCode)}
                  >
                    {COMPANIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name} ({c.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="np-option">Jenis / Opsi Project *</label>
                  <select
                    id="np-option"
                    className="select"
                    value={npOption}
                    onChange={(e) => setNpOption(e.target.value as ProjectOptionCode)}
                  >
                    {optionsForCompany(npCompany).map((o) => (
                      <option key={o.code} value={o.code}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ padding: '10px 12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', background: 'var(--bg-subtle)' }}>
                <div className="text-xs text-secondary" style={{ marginBottom: 6 }}>{currentOptSpec.hint}</div>
                <div className="row-gap" style={{ flexWrap: 'wrap' }}>
                  {previewDocs.map((d) => (
                    <span
                      key={d.id}
                      className={`badge ${
                        isAutoFilledDoc(d)
                          ? 'badge-green'
                          : d.required
                            ? 'badge-blue'
                            : 'badge-neutral'
                      }`}
                    >
                      {d.label}
                      {isAutoFilledDoc(d) ? ' (Otomatis)' : !d.required ? ' (Opsional)' : ''}
                    </span>
                  ))}
                </div>
              </div>

              {npCompany === 'AA' && (
                <div className="notice notice-teal" style={{ flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
                  <label className="text-xs row-gap" style={{ cursor: 'pointer', fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={npHasBc25}
                      onChange={(e) => setNpHasBc25(e.target.checked)}
                    />
                    Aktifkan lanjutan BC 2.5 sekarang (butuh LS)
                  </label>
                  <input
                    className="input input-sm mono"
                    style={{ maxWidth: 220 }}
                    placeholder="No. Surat Keputusan (opsional)"
                    value={npSkRef}
                    onChange={(e) => setNpSkRef(e.target.value)}
                  />
                </div>
              )}

              {npCompany === 'SIM' && (
                <div className="notice notice-amber">
                  <label className="text-xs row-gap" style={{ cursor: 'pointer', fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={npNeedsLartasDi}
                      onChange={(e) => setNpNeedsLartasDi(e.target.checked)}
                    />
                    Project ini membutuhkan dokumen LARTAS DI (centang jika dibutuhkan)
                  </label>
                </div>
              )}

              <div className="form-grid-2">
                <div className="field">
                  <label className="field-label" htmlFor="new-prj-name">Nama Project *</label>
                  <input
                    id="new-prj-name"
                    className="input"
                    required
                    maxLength={200}
                    placeholder="mis. Impor Bahan Baku Batch 02"
                    value={prjName}
                    onChange={(e) => setPrjName(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="new-prj-code">Kode Project (Opsional)</label>
                  <input
                    id="new-prj-code"
                    className="input mono"
                    maxLength={40}
                    placeholder="Otomatis"
                    value={prjCode}
                    onChange={(e) => setPrjCode(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-grid-3">
                <div className="field">
                  <label className="field-label">ETA / Kapal Datang</label>
                  <input type="date" className="input" value={etaDate} onChange={(e) => setEtaDate(e.target.value)} />
                </div>
                <div className="field">
                  <label className="field-label">Target Closing</label>
                  <input type="date" className="input" value={targetClosingDate} onChange={(e) => setTargetClosingDate(e.target.value)} />
                </div>
                <div className="field">
                  <label className="field-label">Nama Kapal</label>
                  <input className="input" placeholder="mis. COSCO HARMONY" value={vesselName} onChange={(e) => setVesselName(e.target.value)} />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="field">
                  <label className="field-label">No. B/L (Opsional)</label>
                  <input className="input mono" value={blAwb} onChange={(e) => setBlAwb(e.target.value)} />
                </div>
                <div className="field">
                  <label className="field-label">No. Kontainer (Opsional)</label>
                  <input className="input mono" value={containerNo} onChange={(e) => setContainerNo(e.target.value)} />
                </div>
              </div>

              <div className="field">
                <label className="field-label">Catatan</label>
                <textarea className="textarea" maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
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
              <button id="btn-submit-project" type="submit" className="btn btn-primary" disabled={isSubmitting}>
                {isSubmitting ? 'Menyimpan...' : 'Simpan Project'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

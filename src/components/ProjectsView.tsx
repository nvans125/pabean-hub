import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  FolderPlus,
  Lock,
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
  BC25_LANE_OPTIONS,
  COMPANIES,
  COMPANY_BY_CODE,
  type CompanyCode,
  type ProjectOptionCode,
  buildBc25FromParent,
  canCloseShipment,
  detectCompanyCode,
  findBc23Parent,
  findBc25Child,
  getDisplayDocType,
  getOptionSpec,
  getProjectOptionLabel,
  getStageShortLabel,
  getWorkflowSteps,
  hasCheckedInvoiceInterchange,
  isAutoFilledDoc,
  isBc25Active,
  isBc25SppbComplete,
  isInvoiceInterchangeItem,
  isShipmentComplete,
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
type DocFilter = 'all' | 'pending' | 'done';

const DOC_CATEGORY_LABEL: Record<ChecklistItem['category'], string> = {
  WAJIB: 'Dok. Wajib',
  KEPABEANAN: 'Kepabeanan',
  SKA_FTA: 'SKA / FTA',
  LARTAS: 'Lartas',
  LOGISTIK: 'Logistik',
};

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
  const [docFilter, setDocFilter] = useState<DocFilter>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(initialSelectedId || shipments[0]?.id || '');
  const [createOpen, setCreateOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Add custom doc state
  const [newDocLabel, setNewDocLabel] = useState('');
  const [newDocCategory, setNewDocCategory] = useState<ChecklistItem['category']>('WAJIB');
  const [newDocRequired, setNewDocRequired] = useState(true);
  const [billingDrafts, setBillingDrafts] = useState<Record<string, { code?: string; duty?: string }>>({});

  // New Project modal state
  const today = getTodayIso();
  const [npCompany, setNpCompany] = useState<CompanyCode>(initialCompanyFilter || 'AA');
  const [npOption, setNpOption] = useState<ProjectOptionCode>(
    optionsForCompany(initialCompanyFilter || 'AA')[0].code
  );
  const [npHasBc25, setNpHasBc25] = useState(false);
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
      }),
    [currentOptSpec, npHasBc25, npNeedsLartasDi]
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
      if (isShipmentComplete(s)) {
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
      lane: opt.storageDocType === 'BC 2.3' ? 'HIJAU' : 'BELUM',
      status: 'DRAFT',
      pic: '',
      notes: notes.trim(),
      checklist: opt.buildDocs({
        hasBc25: npCompany === 'AA' && npHasBc25,
        needsLartasDi: npCompany === 'SIM' && npNeedsLartasDi,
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

  const handleCreateOrOpenBc25 = async (parent: Shipment) => {
    const existing = findBc25Child(parent, shipments);
    if (existing) {
      setSelectedId(existing.id);
      setTab(isShipmentComplete(existing) ? 'closed' : 'active');
      onNotify(`Membuka Form BC 2.5 (${existing.projectCode}).`);
      return;
    }
    const child = buildBc25FromParent(parent, getTodayIso(), generateId('shp'));
    const res = await onUpsertShipment(child);
    if (!res.id) return;
    setSelectedId(res.id);
    setTab('active');
    onNotify('Form BC 2.5 dibuat dengan dokumen wajib INVPL, SC, ECOO, dan LS.');
  };

  const handleSetBc25Lane = async (s: Shipment, nextLane: Shipment['lane']) => {
    if (!s.billingPaid && nextLane !== 'BELUM') {
      onNotify('Bayar Kode Billing BC 2.5 terlebih dahulu sebelum memilih Penjaluran (SPPB / SPJK / SPJM).');
      return;
    }
    const nextStatus =
      nextLane === 'HIJAU'
        ? 'RELEASED'
        : nextLane === 'KUNING' || nextLane === 'MERAH'
          ? 'INSPECTION'
          : s.status;
    const label = BC25_LANE_OPTIONS.find((o) => o.value === nextLane)?.label ?? nextLane;
    const res = await onUpsertShipment({
      ...s,
      lane: nextLane,
      status: s.status === 'DONE' ? 'DONE' : nextStatus,
      sppbNpeDate: nextLane === 'HIJAU' ? s.sppbNpeDate || getTodayIso() : s.sppbNpeDate,
    });
    if (res.id) {
      if (nextLane === 'HIJAU') {
        setTab('closed');
        onNotify('Penjaluran BC 2.5 selesai: SPPB (tidak perlu Closing).');
      } else {
        onNotify(`Penjaluran BC 2.5 ditetapkan: ${label}.`);
      }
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
              ['closed', `Closing / SPPB (${closedList.length})`],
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
                const isBc25Done = isBc25SppbComplete(p);
                const isClosed = isShipmentComplete(p);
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
                      {isBc25Done ? (
                        <span className="badge badge-green">SPPB</span>
                      ) : isClosed && prog.missingRequired === 0 ? (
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
              const isBc25Doc = selected.docType === 'BC 2.5';
              const steps = getWorkflowSteps(co, selected.docType);
              const activeIdx = steps.findIndex((st) => st.status === selected.status);
              const isBc25Done = isBc25SppbComplete(selected);
              const isClosed = isShipmentComplete(selected);
              const etaDays = selected.eta ? daysDiffFromToday(selected.eta) : null;
              const optLbl = getProjectOptionLabel(selected);
              const bc25On = co === 'AA' && isBc25Active(selected);
              const bc25Child = selected.docType === 'BC 2.3' ? findBc25Child(selected, shipments) : undefined;
              const bc23Parent = isBc25Doc ? findBc23Parent(selected, shipments) : undefined;
              const draft = billingDrafts[selected.id] ?? {};
              const billingCodeVal = draft.code ?? selected.billingCode ?? '';
              const dutyVal = draft.duty ?? String(selected.estimatedDutyIdr ?? 0);

              return (
                <div className="stack-md">
                  {/* Header */}
                  <div className="row-between" style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, paddingBottom: 14, borderBottom: '1px solid var(--border-subtle)' }}>
                    <div style={{ minWidth: 0 }}>
                      <div className="row-gap" style={{ flexWrap: 'wrap', marginBottom: 6 }}>
                        <span className="badge badge-neutral mono">{selected.projectCode}</span>
                        <span className="badge badge-blue">{getDisplayDocType(selected)}</span>
                        {optLbl && <span className="badge badge-teal">{optLbl}</span>}
                        {co === 'AA' && selected.docType === 'BC 2.3' && bc25On && (
                          <span className="badge badge-amber">BC 2.5 Aktif (LS Wajib)</span>
                        )}
                        {isBc25Doc && <span className="badge badge-amber">Keluar Barang TPB</span>}
                        {isBc25Done && <span className="badge badge-green">Selesai (SPPB)</span>}
                        <LaneBadge lane={selected.lane} docType={selected.docType} />
                      </div>
                      <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 2 }}>{selected.projectName}</h2>
                      <div className="text-xs text-secondary">
                        {selected.importerName}
                        {selected.blAwb ? ` • B/L: ${selected.blAwb}` : ''}
                        {selected.containerNo ? ` • ${selected.containerNo}` : ''}
                      </div>
                    </div>
                    <div className="row-gap" style={{ flexWrap: 'wrap' }}>
                      {bc23Parent && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setSelectedId(bc23Parent.id);
                            setTab(isShipmentComplete(bc23Parent) ? 'closed' : 'active');
                          }}
                        >
                          ← BC 2.3 Asal
                        </button>
                      )}
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => onEditShipment(selected)}>
                        Edit Detail
                      </button>
                      {!isBc25Doc && (
                        <button
                          type="button"
                          className={`btn btn-sm ${isClosed ? 'btn-secondary' : 'btn-teal'}`}
                          onClick={() => handleToggleClosing(selected)}
                        >
                          {isClosed ? <RotateCcw size={14} /> : <CheckCircle2 size={14} />}
                          {isClosed ? 'Buka Kembali' : 'Closing / Selesai'}
                        </button>
                      )}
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
                  {isClosed && !isBc25Doc && prog.missingRequired > 0 && (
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

                  {/* Sequential Flow Stepper */}
                  {(() => {
                    const effectiveIdx = activeIdx >= 0 ? activeIdx : 0;
                    const displayStageNo = isClosed || isBc25Done ? steps.length : Math.min(steps.length, effectiveIdx + 1);
                    return (
                      <div className="pipeline-card">
                        <div className="pipeline-header">
                          <div className="row-gap" style={{ gap: 8 }}>
                            <span className="pipeline-title">
                              {isBc25Doc
                                ? 'Alur BC 2.5 (Dokumen → Sending PIB → Billing → Penjaluran → SPPB)'
                                : 'Urutan Project (Awal → Closing)'}
                            </span>
                            <span className={`badge ${isClosed || isBc25Done ? 'badge-green' : 'badge-teal'}`}>
                              {isClosed || isBc25Done
                                ? `Selesai (${steps.length}/${steps.length})`
                                : `Tahap ${displayStageNo} dari ${steps.length}`}
                            </span>
                          </div>
                          <span className="text-xs text-muted">
                            {isBc25Doc ? 'Cukup sampai SPPB (tidak perlu Closing)' : 'Klik tahap untuk memperbarui'}
                          </span>
                        </div>

                        <div className="pipeline-track" role="list" aria-label="Tahapan project">
                          {steps.map((st, idx) => {
                            const isDone = (isClosed || isBc25Done) ? idx < steps.length - 1 : activeIdx >= 0 && idx < activeIdx;
                            const isCur = (isClosed || isBc25Done) ? idx === steps.length - 1 : st.status === selected.status;
                            const isLocked =
                              isBc25Doc &&
                              !selected.billingPaid &&
                              (st.status === 'INSPECTION' || st.status === 'RELEASED');
                            const shortTitle = st.label.replace(/^\d+\.\s*/, '');
                            const prevComplete = isDone || isCur;
                            const nextComplete = isDone;
                            const stateClass = isCur
                              ? isClosed || isBc25Done
                                ? 'done current'
                                : 'current'
                              : isDone
                                ? 'done'
                                : isLocked
                                  ? 'locked'
                                  : 'upcoming';

                            return (
                              <div
                                key={st.status}
                                role="listitem"
                                className={`pipeline-step-wrap ${prevComplete && idx > 0 ? 'prev-active' : ''} ${nextComplete && idx < steps.length - 1 ? 'next-active' : ''}`}
                              >
                                <button
                                  type="button"
                                  className={`pipeline-step ${stateClass}`}
                                  aria-current={isCur ? 'step' : undefined}
                                  title={
                                    isLocked
                                      ? 'Bayar Kode Billing BC 2.5 terlebih dahulu'
                                      : `Pindah ke tahap: ${st.label}`
                                  }
                                  onClick={async () => {
                                    if (st.status === 'DONE') {
                                      await handleToggleClosing(selected);
                                      return;
                                    }
                                    if (isLocked) {
                                      onNotify('Bayar Kode Billing BC 2.5 terlebih dahulu sebelum masuk tahap Penjaluran / Keluar TPB.');
                                      return;
                                    }
                                    const res = await onUpsertShipment({ ...selected, status: st.status, closedAt: '' });
                                    if (res.id) onNotify(`Tahap diperbarui ke: ${st.label}`);
                                  }}
                                >
                                  <span className="pipeline-node" aria-hidden="true">
                                    {isDone || (isCur && (isClosed || isBc25Done)) ? (
                                      <Check size={14} strokeWidth={2.75} />
                                    ) : isLocked ? (
                                      <Lock size={12} />
                                    ) : (
                                      idx + 1
                                    )}
                                  </span>
                                  <span className="pipeline-label">{shortTitle}</span>
                                  <span className="pipeline-meta">
                                    {isCur && (isClosed || isBc25Done)
                                      ? 'Selesai'
                                      : isCur
                                        ? 'Aktif'
                                        : isDone
                                          ? 'Selesai'
                                          : isLocked
                                            ? 'Terkunci'
                                            : 'Menunggu'}
                                  </span>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  {/* AA BC 2.3 -> BC 2.5 Panel */}
                  {co === 'AA' && selected.docType === 'BC 2.3' && (
                    <div className="notice notice-teal" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                      <div className="text-xs" style={{ flex: 1, minWidth: 220 }}>
                        <strong>Lanjutan BC 2.5 (Mengeluarkan Barang dari TPB):</strong>{' '}
                        {bc25Child
                          ? `Form BC 2.5 sudah dibuat (${bc25Child.projectCode}). Dokumen wajib BC 2.5: INVPL, SC, ECOO, LS.`
                          : 'Setelah BC 2.3, buat Form BC 2.5 dengan dokumen lampiran INVPL, SC, ECOO, dan LS (serta Kode Billing & Penjaluran SPPB/SPJK/SPJM).'}
                      </div>
                      <div className="row-gap" style={{ flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() => handleCreateOrOpenBc25(selected)}
                        >
                          {bc25Child ? 'Buka Form BC 2.5' : 'Buat Form BC 2.5'}
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm ${bc25On ? 'btn-secondary' : 'btn-teal'}`}
                          onClick={() => handleToggleBc25(selected)}
                        >
                          {bc25On ? 'Nonaktifkan LS' : 'Aktifkan LS'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Dedicated BC 2.5 Billing & Penjaluran Panel */}
                  {isBc25Doc && (
                    <div
                      className="surface"
                      style={{
                        padding: 14,
                        border: '1px solid var(--teal-200, #99f6e4)',
                        background: 'var(--bg-subtle)',
                      }}
                    >
                      <div className="stack-md">
                        <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 13 }}>
                              Sending PIB BC 2.5 → Kode Billing → Penjaluran
                            </div>
                            <div className="text-xs text-muted">
                              Saat Sending PIB BC 2.5, Kode Billing muncul untuk dibayar. Setelah lunas, pilih Penjaluran: <strong>SPPB</strong>, <strong>SPJK</strong>, atau <strong>SPJM</strong>.
                            </div>
                          </div>
                          <span className={`badge ${selected.billingPaid ? 'badge-green' : 'badge-amber'}`}>
                            {selected.billingPaid ? 'Billing Lunas (NTPN)' : 'Menunggu Pembayaran Billing'}
                          </span>
                        </div>

                        <div className="form-grid-3" style={{ alignItems: 'end' }}>
                          <div className="field">
                            <label className="field-label" htmlFor="bc25-billing-code">Kode Billing BC 2.5</label>
                            <input
                              id="bc25-billing-code"
                              className="input mono"
                              placeholder="82026..."
                              value={billingCodeVal}
                              onChange={(e) =>
                                setBillingDrafts((prev) => ({
                                  ...prev,
                                  [selected.id]: { ...prev[selected.id], code: e.target.value },
                                }))
                              }
                            />
                          </div>
                          <div className="field">
                            <label className="field-label" htmlFor="bc25-duty-idr">Pungutan Aktual BC 2.5 (IDR)</label>
                            <input
                              id="bc25-duty-idr"
                              type="number"
                              min="0"
                              className="input mono"
                              value={dutyVal}
                              onChange={(e) =>
                                setBillingDrafts((prev) => ({
                                  ...prev,
                                  [selected.id]: { ...prev[selected.id], duty: e.target.value },
                                }))
                              }
                            />
                          </div>
                          <div className="row-gap" style={{ flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn btn-sm btn-secondary"
                              onClick={async () => {
                                const codeTrim = billingCodeVal.trim();
                                const nextDuty = Math.max(0, Number(dutyVal) || 0);
                                const nextStatus =
                                  !selected.billingPaid && codeTrim && selected.status === 'DRAFT'
                                    ? 'BILLING'
                                    : !selected.billingPaid && codeTrim && selected.status === 'SUBMITTED'
                                      ? 'BILLING'
                                      : selected.status;
                                const res = await onUpsertShipment({
                                  ...selected,
                                  billingCode: codeTrim,
                                  estimatedDutyIdr: nextDuty,
                                  status: nextStatus,
                                });
                                if (res.id) {
                                  onNotify('Kode Billing & pungutan BC 2.5 disimpan.');
                                }
                              }}
                            >
                              Simpan Billing
                            </button>
                            <button
                              type="button"
                              className={`btn btn-sm ${selected.billingPaid ? 'btn-secondary' : 'btn-primary'}`}
                              onClick={async () => {
                                const nextPaid = !selected.billingPaid;
                                const codeTrim = billingCodeVal.trim();
                                const nextDuty = Math.max(0, Number(dutyVal) || 0);
                                const res = await onUpsertShipment({
                                  ...selected,
                                  billingCode: codeTrim,
                                  estimatedDutyIdr: nextDuty,
                                  billingPaid: nextPaid,
                                  lane: nextPaid ? selected.lane : 'BELUM',
                                  status:
                                    selected.status === 'DONE'
                                      ? 'DONE'
                                      : nextPaid
                                        ? 'INSPECTION'
                                        : 'BILLING',
                                });
                                if (res.id) {
                                  onNotify(
                                    nextPaid
                                      ? 'Billing BC 2.5 ditandai lunas. Penjaluran (SPPB / SPJK / SPJM) kini aktif.'
                                      : 'Status Billing BC 2.5 diubah ke Belum Lunas.'
                                  );
                                }
                              }}
                            >
                              {selected.billingPaid ? 'Batalkan Lunas' : 'Tandai Billing Lunas'}
                            </button>
                          </div>
                        </div>

                        <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 10 }}>
                          <div className="row-between" style={{ marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
                            <span className="text-xs font-semibold text-secondary" style={{ textTransform: 'uppercase' }}>
                              Penjaluran BC 2.5 (Setelah Billing Dibayarkan)
                            </span>
                            {!selected.billingPaid && (
                              <span className="text-xs text-muted">
                                Terkunci — bayar Kode Billing terlebih dahulu
                              </span>
                            )}
                          </div>
                          <div className="row-gap" style={{ flexWrap: 'wrap' }}>
                            {BC25_LANE_OPTIONS.filter((opt) => opt.value !== 'BELUM').map((opt) => {
                              const active = selected.lane === opt.value;
                              const activeClass =
                                opt.value === 'HIJAU'
                                  ? 'btn-teal'
                                  : opt.value === 'KUNING'
                                    ? 'btn-primary'
                                    : 'btn-danger';
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  disabled={!selected.billingPaid}
                                  title={opt.description}
                                  className={`btn btn-sm ${active ? activeClass : 'btn-secondary'}`}
                                  onClick={() => handleSetBc25Lane(selected, opt.value)}
                                >
                                  {active ? '✓ ' : ''}{opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Checklist Dokumen */}
                  {(() => {
                    const totalItems = selected.checklist.length;
                    const doneItems = selected.checklist.filter((c) => c.checked).length;
                    const pendingItems = selected.checklist.filter((c) => {
                      const isLartasDi = c.id === 'doc-LARTAS_DI' || /lartas\s*di/i.test(c.label);
                      const isLs = c.id === 'doc-LS' || c.id.startsWith('doc-BC25_');
                      const isInactive = !c.required && (isLs || isLartasDi);
                      return !c.checked && !isInactive;
                    }).length;
                    const visibleDocs = selected.checklist.filter((item) => {
                      const isLartasDi = item.id === 'doc-LARTAS_DI' || /lartas\s*di/i.test(item.label);
                      const isLs = item.id === 'doc-LS' || item.id.startsWith('doc-BC25_');
                      const isInactive = !item.required && (isLs || isLartasDi);
                      if (docFilter === 'done') return item.checked;
                      if (docFilter === 'pending') return !item.checked && !isInactive;
                      return true;
                    });
                    return (
                      <div className="checklist-card">
                        <div className="checklist-card-header">
                          <div className="stack-xs" style={{ minWidth: 200, flex: 1 }}>
                            <div className="row-gap" style={{ gap: 8 }}>
                              <span className="checklist-title">Dokumen Kelengkapan</span>
                              <span className={`badge mono ${prog.missingRequired === 0 ? 'badge-green' : 'badge-amber'}`}>
                                {prog.done}/{prog.total} • {prog.pct}%
                              </span>
                              {prog.missingRequired > 0 ? (
                                <span className="badge badge-red">Kurang {prog.missingRequired} Wajib</span>
                              ) : (
                                <span className="badge badge-green">Lengkap</span>
                              )}
                            </div>
                            <div className="text-xs text-muted">
                              {prog.missingRequired > 0
                                ? `${prog.missingRequired} dokumen wajib belum lengkap — klik baris atau kotak centang untuk menandai.`
                                : 'Semua dokumen wajib sudah lengkap dan siap diproses.'}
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

                        <div className="checklist-progress-bar">
                          <div className="progress-track" style={{ height: 8 }}>
                            <div
                              className="progress-fill"
                              style={{
                                width: `${prog.pct}%`,
                                background: prog.missingRequired === 0 ? 'var(--green-600)' : 'var(--teal-600)',
                              }}
                            />
                          </div>
                          <div className="checklist-filter-row" role="tablist" aria-label="Filter dokumen checklist">
                            {(
                              [
                                ['all', `Semua (${totalItems})`],
                                ['pending', `Belum Ada (${pendingItems})`],
                                ['done', `Selesai (${doneItems})`],
                              ] as [DocFilter, string][]
                            ).map(([key, label]) => (
                              <button
                                key={key}
                                type="button"
                                role="tab"
                                aria-selected={docFilter === key}
                                className={`checklist-filter-pill ${docFilter === key ? 'active' : ''}`}
                                onClick={() => setDocFilter(key)}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="checklist-list">
                          {visibleDocs.length === 0 ? (
                            <div className="checklist-empty">
                              {docFilter === 'pending'
                                ? 'Tidak ada dokumen yang kurang pada filter ini.'
                                : docFilter === 'done'
                                  ? 'Belum ada dokumen yang dicentang.'
                                  : 'Belum ada dokumen pada project ini.'}
                            </div>
                          ) : (
                            visibleDocs.map((item) => {
                              const auto = isAutoFilledDoc(item);
                              const isInterchange = isInvoiceInterchangeItem(item);
                              const isLartasDi = item.id === 'doc-LARTAS_DI' || /lartas\s*di/i.test(item.label);
                              const isLs = item.id === 'doc-LS' || item.id.startsWith('doc-BC25_');
                              const isInactive = !item.required && (isLs || isLartasDi);
                              const isMissingReq = !item.checked && item.required && !isInactive;
                              const rowClass = [
                                'checklist-row',
                                item.checked ? 'is-checked' : '',
                                isMissingReq ? 'is-missing-req' : '',
                                isInactive ? 'is-inactive' : '',
                              ]
                                .filter(Boolean)
                                .join(' ');
                              return (
                                <div key={item.id} className={rowClass}>
                                  <button
                                    type="button"
                                    className={`doc-check-btn ${item.checked ? 'checked' : ''} ${isMissingReq ? 'required-empty' : ''}`}
                                    disabled={isInactive}
                                    onClick={() => onToggleChecklist(selected.id, item.id)}
                                    aria-label={`Centang ${item.label}`}
                                    aria-pressed={item.checked}
                                  >
                                    {item.checked && <Check size={13} strokeWidth={2.75} />}
                                  </button>

                                  <div
                                    className="checklist-content"
                                    onClick={() => {
                                      if (!isInactive) onToggleChecklist(selected.id, item.id);
                                    }}
                                    style={{ cursor: isInactive ? 'default' : 'pointer' }}
                                  >
                                    <div className={`checklist-item-label ${item.checked ? 'checked' : ''}`}>
                                      {item.label}
                                    </div>
                                    <div className="checklist-badges">
                                      <span className="doc-cat-chip">
                                        {DOC_CATEGORY_LABEL[item.category] ?? item.category}
                                      </span>
                                      {auto && <span className="badge badge-green">Otomatis Terisi</span>}
                                      {isLs && <span className="badge badge-blue">BC 2.5</span>}
                                      {isInterchange && !item.checked && (
                                        <span className="badge badge-amber">Syarat Closing</span>
                                      )}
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

                                  <div className="checklist-actions">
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
                                        className="btn btn-ghost btn-sm checklist-delete-btn"
                                        onClick={() => onDeleteChecklistItem(selected.id, item.id)}
                                        aria-label={`Hapus ${item.label}`}
                                        title="Hapus dokumen tambahan"
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>

                        <form onSubmit={handleAddDoc} className="checklist-add-bar">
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
                            aria-label="Kategori dokumen"
                          >
                            <option value="WAJIB">Dok. Wajib</option>
                            <option value="KEPABEANAN">Kepabeanan</option>
                            <option value="SKA_FTA">SKA / FTA</option>
                            <option value="LARTAS">Lartas</option>
                            <option value="LOGISTIK">Logistik</option>
                          </select>
                          <label className="checklist-req-toggle">
                            <input
                              type="checkbox"
                              className="check-box"
                              style={{ marginTop: 0, width: 15, height: 15 }}
                              checked={newDocRequired}
                              onChange={(e) => setNewDocRequired(e.target.checked)}
                            />
                            <span>Wajib</span>
                          </label>
                          <button type="submit" className="btn btn-primary btn-sm" disabled={!newDocLabel.trim()}>
                            <Plus size={14} /> Tambah
                          </button>
                        </form>
                      </div>
                    );
                  })()}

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
                      <div className="text-xs text-muted">
                        {selected.docType === 'BC 2.5' ? 'Target SPPB' : 'Target Closing'}
                      </div>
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
                <div className="notice notice-teal">
                  <label className="text-xs row-gap" style={{ cursor: 'pointer', fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={npHasBc25}
                      onChange={(e) => setNpHasBc25(e.target.checked)}
                    />
                    Aktifkan lanjutan BC 2.5 sekarang (butuh LS)
                  </label>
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

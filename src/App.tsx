import { useCallback, useEffect, useMemo, useState } from 'react';
import { LogIn, Menu, Search } from 'lucide-react';
import type { HsCodeEntry, NavTab, Shipment } from './types/exim';
import { type CompanyCode, canCloseShipment } from './lib/companyRules';
import { buildReminders } from './lib/reminders';
import { useEximStore } from './hooks/useEximStore';
import { getTodayIso } from './lib/format';
import { Sidebar } from './components/Sidebar';
import { CommandPalette } from './components/CommandPalette';
import { ToastRegion, type ToastMessage } from './components/Toast';
import { OverviewView } from './components/OverviewView';
import { RemindersView } from './components/RemindersView';
import { RatesView } from './components/RatesView';
import { ProjectsView } from './components/ProjectsView';
import { ShipmentsView } from './components/ShipmentsView';
import { ShipmentDrawer } from './components/ShipmentDrawer';
import { ShipmentFormModal } from './components/ShipmentFormModal';
import { ChecklistView } from './components/ChecklistView';
import { CalculatorView } from './components/CalculatorView';
import { HsCodeView } from './components/HsCodeView';
import { CbmView } from './components/CbmView';
import { SettingsView } from './components/SettingsView';

const TAB_TITLES: Record<NavTab, string> = {
  overview: 'Ringkasan Operasional Impor',
  reminders: 'Pusat Reminder',
  projects: 'Project Impor (AA, AMA, SIM)',
  rates: 'Kurs Pajak (NDPBM) Kemenkeu',
  shipments: 'Daftar Shipment',
  checklist: 'Checklist Dokumen',
  calculator: 'Kalkulator Bea Masuk & PDRI',
  hscode: 'Referensi HS Code',
  cbm: 'CBM & Kontainer',
  settings: 'Data & Pengaturan',
};

export default function App() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  const store = useEximStore(notify);
  const { state, authUi, kursMeta } = store;

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [projectCompanyFilter, setProjectCompanyFilter] = useState<CompanyCode | ''>('');
  const [projectFocusId, setProjectFocusId] = useState<string>('');
  const [projectsViewKey, setProjectsViewKey] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [selectedShipmentId, setSelectedShipmentId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingShipment, setEditingShipment] = useState<Shipment | null>(null);
  const [pendingHsCode, setPendingHsCode] = useState<HsCodeEntry | null>(null);
  const [calcSeedKey, setCalcSeedKey] = useState(0);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [activeTab]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const selectedShipment = selectedShipmentId
    ? state.shipments.find((s) => s.id === selectedShipmentId) ?? null
    : null;

  const activeShipments = state.shipments.filter((s) => s.status !== 'DONE');
  const reminders = useMemo(() => buildReminders(state.shipments, 7), [state.shipments]);

  const handleOpenNewShipment = () => {
    setEditingShipment(null);
    setFormOpen(true);
  };

  const handleEditShipment = (s: Shipment) => {
    setEditingShipment(s);
    setFormOpen(true);
  };

  const handleOpenProject = (s: Shipment) => {
    setProjectCompanyFilter('');
    setProjectFocusId(s.id);
    setProjectsViewKey((k) => k + 1);
    setActiveTab('projects');
  };

  const handleOpenCompany = (code: CompanyCode) => {
    setProjectCompanyFilter(code);
    setProjectFocusId('');
    setProjectsViewKey((k) => k + 1);
    setActiveTab('projects');
  };

  const handleUseHsCode = (hs: HsCodeEntry) => {
    setPendingHsCode(hs);
    setCalcSeedKey((k) => k + 1);
    setActiveTab('calculator');
    notify(`Tarif HS ${hs.code} dimuat ke kalkulator.`);
  };

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={activeTab}
        onSelect={setActiveTab}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeShipmentsCount={activeShipments.length}
        reminderCount={reminders.totalCount}
        criticalCount={reminders.criticalCount}
        ndpbmRates={state.ndpbmRates}
        kmkNumber={kursMeta.kmkNumber}
        authUi={authUi}
        onSignIn={store.signInWithGoogle}
        onSignOut={store.signOutUser}
      />

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu navigasi"
            >
              <Menu size={18} />
            </button>
            <div className="topbar-breadcrumb">
              Pabean Hub <span style={{ margin: '0 6px', opacity: 0.45 }}>/</span>{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{TAB_TITLES[activeTab]}</strong>
            </div>
          </div>

          <div className="topbar-right">
            <button
              id="btn-quick-search"
              type="button"
              className="search-trigger"
              onClick={() => setCmdOpen(true)}
              aria-label="Pencarian cepat (Ctrl+K)"
            >
              <Search size={15} aria-hidden="true" />
              <span className="search-trigger-text">Cari Project, No. Aju, B/L...</span>
              <kbd className="search-kbd">Ctrl K</kbd>
            </button>
          </div>
        </header>

        <main className="page-content">
          {store.syncError && (
            <div
              className="notice notice-red no-print"
              role="alert"
              style={{
                marginBottom: 18,
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
              }}
            >
              <span className="text-xs">{store.syncError}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.location.reload()}>
                Muat Ulang
              </button>
            </div>
          )}
          {authUi.authReady && !authUi.user && (
            <div
              className="notice notice-teal no-print"
              style={{
                marginBottom: 18,
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
              }}
            >
              <span className="text-xs">
                Langsung pakai pratinjau data 3 perusahaan (AA, AMA, SIM) &amp; Kurs Pajak live tanpa login. Masuk Google hanya saat ingin menyimpan project pribadi ke cloud secara aman.
              </span>
              <div className="row-gap">
                {authUi.needsBrowserFallback && (
                  <a
                    href={authUi.standaloneUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary btn-sm"
                  >
                    Open in Browser to Sign In
                  </a>
                )}
                <button type="button" className="btn btn-teal btn-sm" onClick={store.signInWithGoogle}>
                  <LogIn size={13} />
                  Simpan ke Akun Google
                </button>
              </div>
            </div>
          )}

          {activeTab === 'overview' && (
            <OverviewView
              shipments={state.shipments}
              reminders={reminders}
              ndpbmRates={state.ndpbmRates}
              kursMeta={kursMeta}
              onRefreshKurs={() => store.refreshKursPajak(true)}
              onOpenProject={handleOpenProject}
              onOpenCompany={handleOpenCompany}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'reminders' && (
            <RemindersView
              reminders={reminders}
              etaWindowDays={7}
              onOpenProject={handleOpenProject}
            />
          )}

          {activeTab === 'rates' && (
            <RatesView
              ndpbmRates={state.ndpbmRates}
              kursMeta={kursMeta}
              onRefreshKurs={() => store.refreshKursPajak(true)}
            />
          )}

          {activeTab === 'projects' && (
            <ProjectsView
              key={projectsViewKey}
              shipments={state.shipments}
              initialCompanyFilter={projectCompanyFilter}
              initialSelectedId={projectFocusId}
              isEmptyAccount={store.isEmptyAccount}
              onSeedDemo={store.seedDemoIntoAccount}
              onUpsertShipment={store.upsertShipment}
              onEditShipment={handleEditShipment}
              onDeleteShipment={store.deleteShipment}
              onToggleChecklist={store.toggleChecklistItem}
              onAddChecklistItem={store.addChecklistItem}
              onDeleteChecklistItem={store.deleteChecklistItem}
              onNotify={notify}
            />
          )}

          {activeTab === 'shipments' && (
            <ShipmentsView
              shipments={state.shipments}
              onOpenShipment={(s) => setSelectedShipmentId(s.id)}
              onNewShipment={handleOpenNewShipment}
              onNotify={notify}
            />
          )}

          {activeTab === 'checklist' && (
            <ChecklistView
              shipments={state.shipments}
              onToggleChecklist={store.toggleChecklistItem}
              onNotify={notify}
            />
          )}

          {activeTab === 'calculator' && (
            <CalculatorView
              key={calcSeedKey}
              ndpbmRates={state.ndpbmRates}
              savedCalculations={state.savedCalculations}
              initialHsCode={pendingHsCode}
              onSaveCalculation={store.addSavedCalculation}
              onDeleteCalculation={store.deleteSavedCalculation}
              onNotify={notify}
            />
          )}

          {activeTab === 'hscode' && (
            <HsCodeView
              hsCodes={state.hsCodes}
              onUseInCalculator={handleUseHsCode}
              onSaveHsCode={store.upsertHsCode}
              onDeleteHsCode={async (id) => {
                const ok = await store.deleteHsCode(id);
                if (ok) notify('HS Code dihapus.');
              }}
              onNotify={notify}
            />
          )}

          {activeTab === 'cbm' && <CbmView />}

          {activeTab === 'settings' && (
            <SettingsView
              state={state}
              kursMeta={kursMeta}
              onRefreshKurs={() => store.refreshKursPajak(true)}
              onOpenRates={() => setActiveTab('rates')}
              onImportState={store.importFullState}
              onResetSeed={store.resetToSeed}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      <ShipmentDrawer
        shipment={selectedShipment}
        onClose={() => setSelectedShipmentId(null)}
        onEdit={handleEditShipment}
        onDelete={async (id) => {
          const ok = await store.deleteShipment(id);
          if (ok) notify('Project dihapus.');
          return ok;
        }}
        onOpenProjects={() => setActiveTab('projects')}
        onUpdateStatus={async (s, status) => {
          const nextStatus = s.docType === 'BC 2.5' && status === 'DONE' ? 'RELEASED' : status;
          if (nextStatus === 'DONE') {
            const check = canCloseShipment(s);
            if (!check.allowed) {
              notify(check.reason || 'INVOICE INTERCHANGE belum ada. Tidak bisa Closing.');
              return;
            }
          }
          const res = await store.upsertShipment({
            ...s,
            status: nextStatus,
            closedAt: nextStatus === 'DONE' ? s.closedAt || getTodayIso() : '',
          });
          if (res.id) notify('Status project diperbarui.');
        }}
        onUpdateLane={async (s, lane) => {
          if (s.docType === 'BC 2.5' && !s.billingPaid && lane !== 'BELUM') {
            notify('Bayar Kode Billing BC 2.5 terlebih dahulu sebelum menetapkan Penjaluran (SPPB / SPJK / SPJM).');
            return;
          }
          const res = await store.upsertShipment({ ...s, lane });
          if (res.id) notify(s.docType === 'BC 2.5' ? 'Penjaluran BC 2.5 diperbarui.' : 'Jalur kepabeanan diperbarui.');
        }}
        onTogglePaid={async (s) => {
          const nextPaid = !s.billingPaid;
          const res = await store.upsertShipment({ ...s, billingPaid: nextPaid });
          if (res.id) {
            notify(nextPaid ? 'Billing ditandai Lunas.' : 'Status billing diubah ke Belum Lunas.');
          }
        }}
        onToggleChecklist={store.toggleChecklistItem}
        onAddChecklistItem={store.addChecklistItem}
        onDeleteChecklistItem={store.deleteChecklistItem}
        onNotify={notify}
      />

      {formOpen && (
        <ShipmentFormModal
          initial={editingShipment}
          defaultPic=""
          onClose={() => setFormOpen(false)}
          onSave={async (shipment) => {
            const res = await store.upsertShipment(shipment);
            if (!res.id) return { ok: false, error: res.error };
            setFormOpen(false);
            setSelectedShipmentId(res.id);
            notify(editingShipment ? 'Perubahan project disimpan.' : 'Project baru ditambahkan.');
            return { ok: true };
          }}
        />
      )}

      {cmdOpen && (
        <CommandPalette
          onClose={() => setCmdOpen(false)}
          shipments={state.shipments}
          hsCodes={state.hsCodes}
          onOpenShipment={handleOpenProject}
          onUseHsCode={handleUseHsCode}
        />
      )}

      <ToastRegion toasts={toasts} />
    </div>
  );
}

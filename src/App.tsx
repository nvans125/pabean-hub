import { useCallback, useEffect, useState } from 'react';
import { LogIn, Menu, Search } from 'lucide-react';
import type { HsCodeEntry, NavTab, Shipment } from './types/exim';
import { useEximStore } from './hooks/useEximStore';
import { getFreeTimeStatus, getTodayIso } from './lib/format';
import { Sidebar } from './components/Sidebar';
import { CommandPalette } from './components/CommandPalette';
import { ToastRegion, type ToastMessage } from './components/Toast';
import { OverviewView } from './components/OverviewView';
import { ProjectsView } from './components/ProjectsView';
import { ShipmentsView } from './components/ShipmentsView';
import { ShipmentDrawer } from './components/ShipmentDrawer';
import { ShipmentFormModal } from './components/ShipmentFormModal';
import { ChecklistView } from './components/ChecklistView';
import { CalculatorView } from './components/CalculatorView';
import { HsCodeView } from './components/HsCodeView';
import { CbmView } from './components/CbmView';
import { PartnersView } from './components/PartnersView';
import { QuotationView } from './components/QuotationView';
import { SettingsView } from './components/SettingsView';

const TAB_TITLES: Record<NavTab, string> = {
  overview: 'Ringkasan Operasional',
  projects: 'Tracking Project',
  shipments: 'Shipment PIB / PEB',
  checklist: 'Checklist & Lartas',
  calculator: 'Kalkulator Bea Masuk & PDRI',
  hscode: 'Referensi HS Code',
  cbm: 'CBM & Kontainer',
  partners: 'Relasi & Importir',
  quotation: 'Penawaran Jasa PPJK',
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
  const { state, authUi } = store;

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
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
  const criticalCount = activeShipments.filter((s) => {
    const ft = getFreeTimeStatus(s);
    return s.lane === 'MERAH' || ft.urgency === 'CRITICAL' || ft.urgency === 'OVERDUE';
  }).length;

  const handleOpenNewShipment = () => {
    setEditingShipment(null);
    setFormOpen(true);
  };

  const handleEditShipment = (s: Shipment) => {
    setEditingShipment(s);
    setFormOpen(true);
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
        criticalCount={criticalCount}
        ndpbmRates={state.ndpbmRates}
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
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => window.location.reload()}
              >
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
                Mode pratinjau data contoh (baca saja). Masuk dengan akun Google untuk menyimpan dan menyinkronkan project Anda.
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
                <button
                  type="button"
                  className="btn btn-teal btn-sm"
                  onClick={store.signInWithGoogle}
                >
                  <LogIn size={13} />
                  Sign in with Google
                </button>
              </div>
            </div>
          )}

          {activeTab === 'overview' && (
            <OverviewView
              shipments={state.shipments}
              onOpenShipment={(s) => setSelectedShipmentId(s.id)}
              onNewShipment={handleOpenNewShipment}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'projects' && (
            <ProjectsView
              shipments={state.shipments}
              defaultPic={state.company.defaultPic}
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
              onDeleteHsCode={(id) => {
                store.deleteHsCode(id);
                notify('HS Code dihapus.');
              }}
              onNotify={notify}
            />
          )}

          {activeTab === 'cbm' && <CbmView />}

          {activeTab === 'partners' && (
            <PartnersView
              partners={state.partners}
              onSavePartner={store.upsertPartner}
              onDeletePartner={(id) => {
                store.deletePartner(id);
                notify('Data relasi dihapus.');
              }}
              onNotify={notify}
            />
          )}

          {activeTab === 'quotation' && (
            <QuotationView
              company={state.company}
              draft={state.quotation}
              onUpdateDraft={store.updateQuotation}
              onNotify={notify}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              state={state}
              onUpdateCompany={store.updateCompany}
              onUpdateNdpbm={store.updateNdpbmRates}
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
        onDelete={(id) => {
          store.deleteShipment(id);
          notify('Shipment dihapus.');
        }}
        onOpenProjects={() => setActiveTab('projects')}
        onUpdateStatus={(s, status) => {
          store.upsertShipment({
            ...s,
            status,
            closedAt: status === 'DONE' ? s.closedAt || getTodayIso() : '',
          });
          notify('Status shipment diperbarui.');
        }}
        onUpdateLane={(s, lane) => {
          store.upsertShipment({ ...s, lane });
          notify('Jalur kepabeanan diperbarui.');
        }}
        onTogglePaid={(s) => {
          store.upsertShipment({ ...s, billingPaid: !s.billingPaid });
          notify(!s.billingPaid ? 'Billing ditandai Lunas.' : 'Status billing diubah ke Belum Lunas.');
        }}
        onToggleChecklist={store.toggleChecklistItem}
        onAddChecklistItem={store.addChecklistItem}
        onDeleteChecklistItem={store.deleteChecklistItem}
        onNotify={notify}
      />

      {formOpen && (
        <ShipmentFormModal
          initial={editingShipment}
          defaultPic={state.company.defaultPic}
          onClose={() => setFormOpen(false)}
          onSave={async (shipment) => {
            const savedId = await store.upsertShipment(shipment);
            if (!savedId) return false;
            setFormOpen(false);
            setSelectedShipmentId(savedId);
            notify(editingShipment ? 'Perubahan shipment disimpan.' : 'Shipment baru ditambahkan.');
            return true;
          }}
        />
      )}

      {cmdOpen && (
        <CommandPalette
          onClose={() => setCmdOpen(false)}
          shipments={state.shipments}
          hsCodes={state.hsCodes}
          partners={state.partners}
          onOpenShipment={(s) => setSelectedShipmentId(s.id)}
          onNavigate={setActiveTab}
          onUseHsCode={handleUseHsCode}
        />
      )}

      <ToastRegion toasts={toasts} />
    </div>
  );
}

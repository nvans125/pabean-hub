import {
  Bell,
  BookOpen,
  Box,
  Calculator,
  ClipboardCheck,
  Coins,
  FolderKanban,
  LayoutDashboard,
  LogIn,
  LogOut,
  Settings,
  Ship,
} from 'lucide-react';
import type { CurrencyCode, NavTab } from '../types/exim';
import type { AuthUiState } from '../hooks/useEximStore';
import { formatNumber } from '../lib/format';

interface SidebarProps {
  activeTab: NavTab;
  onSelect: (tab: NavTab) => void;
  open: boolean;
  onClose: () => void;
  activeShipmentsCount: number;
  reminderCount: number;
  criticalCount: number;
  ndpbmRates: Record<CurrencyCode, number>;
  kmkNumber?: string;
  authUi: AuthUiState;
  onSignIn: () => void;
  onSignOut: () => void;
}

const NAV_GROUPS: {
  label?: string;
  items: { id: NavTab; label: string; icon: typeof LayoutDashboard }[];
}[] = [
  {
    label: 'Operasional Impor',
    items: [
      { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
      { id: 'reminders', label: 'Pusat Reminder', icon: Bell },
      { id: 'projects', label: 'Project Impor', icon: FolderKanban },
      { id: 'shipments', label: 'Daftar Shipment', icon: Ship },
      { id: 'checklist', label: 'Checklist Dokumen', icon: ClipboardCheck },
    ],
  },
  {
    label: 'Kurs & Kalkulasi',
    items: [
      { id: 'rates', label: 'Kurs Pajak Live', icon: Coins },
      { id: 'calculator', label: 'Kalkulator Bea & Pajak', icon: Calculator },
      { id: 'hscode', label: 'Referensi HS Code', icon: BookOpen },
      { id: 'cbm', label: 'CBM & Kontainer', icon: Box },
    ],
  },
  {
    items: [
      { id: 'settings', label: 'Data & Pengaturan', icon: Settings },
    ],
  },
];

export function Sidebar({
  activeTab,
  onSelect,
  open,
  onClose,
  activeShipmentsCount,
  reminderCount,
  criticalCount,
  ndpbmRates,
  kmkNumber,
  authUi,
  onSignIn,
  onSignOut,
}: SidebarProps) {
  return (
    <>
      <div
        className={`sidebar-backdrop ${open ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Navigasi utama">
        <div className="sidebar-brand">
          <div className="sidebar-brand-mark" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M3 8L12 3L21 8V16L12 21L3 16V8Z"
                stroke="#2DD4BF"
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              <path d="M3 8L12 13L21 8" stroke="#2DD4BF" strokeWidth="1.7" />
              <path d="M12 13V21" stroke="#2DD4BF" strokeWidth="1.7" />
            </svg>
          </div>
          <div>
            <div className="sidebar-brand-title">Pabean Hub</div>
            <div className="sidebar-brand-sub">Full Importir • AA • AMA • SIM</div>
          </div>
        </div>

        <nav className="sidebar-nav" style={{ gap: 12, paddingTop: 10 }}>
          {NAV_GROUPS.map((group, idx) => (
            <div
              key={group.label ?? `standalone-${idx}`}
              style={
                !group.label
                  ? {
                      borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                      paddingTop: 10,
                      marginTop: 2,
                    }
                  : undefined
              }
            >
              {group.label && <div className="nav-group-label">{group.label}</div>}
              <div className="nav-list">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      id={`nav-${item.id}`}
                      type="button"
                      className={`nav-item ${isActive ? 'active' : ''}`}
                      style={{ padding: '7px 10px' }}
                      onClick={() => {
                        onSelect(item.id);
                        onClose();
                      }}
                    >
                      <Icon size={16} className="nav-icon" aria-hidden="true" />
                      <span>{item.label}</span>
                      {item.id === 'reminders' && reminderCount > 0 && (
                        <span className={`nav-badge ${criticalCount > 0 ? 'alert' : ''}`}>
                          {reminderCount}
                        </span>
                      )}
                      {item.id === 'projects' && activeShipmentsCount > 0 && (
                        <span className="nav-badge">
                          {activeShipmentsCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          {authUi.user ? (
            <div className="sidebar-footer-row" style={{ marginBottom: 4 }}>
              <span className="truncate" style={{ color: '#f8fafc', fontWeight: 500, maxWidth: 155 }}>
                {authUi.user.displayName || authUi.user.email}
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ color: '#9eb0c6', height: 24, padding: '0 6px' }}
                onClick={onSignOut}
                title="Keluar"
              >
                <LogOut size={13} />
              </button>
            </div>
          ) : (
            <div className="stack-sm" style={{ gap: 6, marginBottom: 4 }}>
              <button
                type="button"
                className="btn btn-teal btn-sm"
                style={{ width: '100%' }}
                onClick={onSignIn}
              >
                <LogIn size={13} />
                Simpan ke Akun Google
              </button>
              {authUi.needsBrowserFallback && (
                <a
                  href={authUi.standaloneUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs"
                  style={{ color: '#2dd4bf', textAlign: 'center' }}
                >
                  Open in Browser to Sign In
                </a>
              )}
            </div>
          )}
          <div className="sidebar-footer-row">
            <span>Kurs Pajak USD</span>
            <span className="mono" style={{ color: '#2dd4bf' }}>
              Rp {formatNumber(ndpbmRates.USD, ndpbmRates.USD % 1 === 0 ? 0 : 2)}
            </span>
          </div>
          {kmkNumber && (
            <div className="sidebar-footer-row" style={{ fontSize: 10, opacity: 0.72 }}>
              <span className="truncate">{kmkNumber}</span>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

import {
  BookOpen,
  Box,
  Calculator,
  ClipboardCheck,
  FileSpreadsheet,
  LayoutDashboard,
  Settings,
  Ship,
  Users,
} from 'lucide-react';
import type { CurrencyCode, NavTab } from '../types/exim';
import { formatNumber } from '../lib/format';

interface SidebarProps {
  activeTab: NavTab;
  onSelect: (tab: NavTab) => void;
  open: boolean;
  onClose: () => void;
  activeShipmentsCount: number;
  criticalCount: number;
  ndpbmRates: Record<CurrencyCode, number>;
}

const NAV_GROUPS: {
  label: string;
  items: { id: NavTab; label: string; icon: typeof LayoutDashboard }[];
}[] = [
  {
    label: 'Operasional',
    items: [
      { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
      { id: 'shipments', label: 'Shipment PIB/PEB', icon: Ship },
      { id: 'checklist', label: 'Checklist & Lartas', icon: ClipboardCheck },
    ],
  },
  {
    label: 'Kalkulasi & Referensi',
    items: [
      { id: 'calculator', label: 'Kalkulator Bea & Pajak', icon: Calculator },
      { id: 'hscode', label: 'Referensi HS Code', icon: BookOpen },
      { id: 'cbm', label: 'CBM & Kontainer', icon: Box },
    ],
  },
  {
    label: 'Master & Sistem',
    items: [
      { id: 'partners', label: 'Relasi & Importir', icon: Users },
      { id: 'quotation', label: 'Penawaran Jasa PPJK', icon: FileSpreadsheet },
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
  criticalCount,
  ndpbmRates,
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
            <div className="sidebar-brand-sub">Workspace PPJK &amp; Importir</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <div className="nav-group-label">{group.label}</div>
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
                      onClick={() => {
                        onSelect(item.id);
                        onClose();
                      }}
                    >
                      <Icon size={17} className="nav-icon" aria-hidden="true" />
                      <span>{item.label}</span>
                      {item.id === 'shipments' && activeShipmentsCount > 0 && (
                        <span className={`nav-badge ${criticalCount > 0 ? 'alert' : ''}`}>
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
          <div className="sidebar-footer-row">
            <span>Kurs NDPBM Acuan</span>
            <span className="text-xs">Lokal</span>
          </div>
          <div className="sidebar-footer-row">
            <span>USD</span>
            <span className="sidebar-rate-pill">Rp {formatNumber(ndpbmRates.USD)}</span>
          </div>
          <div className="sidebar-footer-row">
            <span>EUR</span>
            <span className="sidebar-rate-pill">Rp {formatNumber(ndpbmRates.EUR)}</span>
          </div>
          <div className="sidebar-footer-row">
            <span>CNY</span>
            <span className="sidebar-rate-pill">Rp {formatNumber(ndpbmRates.CNY)}</span>
          </div>
        </div>
      </aside>
    </>
  );
}

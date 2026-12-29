import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Search, Ship, Users, X } from 'lucide-react';
import type { HsCodeEntry, NavTab, Partner, Shipment } from '../types/exim';

interface CommandPaletteProps {
  onClose: () => void;
  shipments: Shipment[];
  hsCodes: HsCodeEntry[];
  partners: Partner[];
  onOpenShipment: (shipment: Shipment) => void;
  onNavigate: (tab: NavTab) => void;
  onUseHsCode: (hs: HsCodeEntry) => void;
}

export function CommandPalette({
  onClose,
  shipments,
  hsCodes,
  partners,
  onOpenShipment,
  onNavigate,
  onUseHsCode,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const q = query.trim().toLowerCase();

  const matchedShipments = useMemo(() => {
    if (!q) return shipments.slice(0, 4);
    return shipments
      .filter((s) =>
        [
          s.projectCode,
          s.projectName,
          s.noAju,
          s.blAwb,
          s.containerNo,
          s.importerName,
          s.commodity,
          s.hsCode,
          s.billingCode,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 5);
  }, [q, shipments]);

  const matchedHs = useMemo(() => {
    if (!q) return hsCodes.slice(0, 2);
    return hsCodes
      .filter((h) => [h.code, h.description, h.category].join(' ').toLowerCase().includes(q))
      .slice(0, 4);
  }, [q, hsCodes]);

  const matchedPartners = useMemo(() => {
    if (!q) return [];
    return partners
      .filter((p) => [p.name, p.pic, p.city, p.country, p.npwp ?? ''].join(' ').toLowerCase().includes(q))
      .slice(0, 3);
  }, [q, partners]);

  return (
    <div className="overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="Pencarian cepat">
      <div className="cmd-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cmd-input-wrap">
          <Search size={18} color="#64768c" aria-hidden="true" />
          <input
            ref={inputRef}
            id="cmd-search-input"
            className="cmd-input"
            placeholder="Cari No. Aju, B/L, Kontainer, HS Code, atau Importir..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
            }}
          />
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Tutup">
            <X size={16} />
          </button>
        </div>

        <div className="cmd-list">
          {matchedShipments.length > 0 && (
            <div style={{ marginBottom: 8 }}>
              <div className="nav-group-label" style={{ paddingTop: 6, color: '#64768c' }}>
                Shipment PIB / PEB
              </div>
              {matchedShipments.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="cmd-item"
                  onClick={() => {
                    onOpenShipment(s);
                    onClose();
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <Ship size={15} color="#0d7377" />
                    <span className="truncate">
                      <strong>{s.projectName || s.importerName}</strong> — {s.importerName}
                    </span>
                  </span>
                  <span className="mono text-xs text-muted">{s.containerNo || s.blAwb}</span>
                </button>
              ))}
            </div>
          )}

          {matchedHs.length > 0 && (
            <div style={{ marginBottom: 8 }}>
              <div className="nav-group-label" style={{ paddingTop: 6, color: '#64768c' }}>
                HS Code (Klik untuk Hitung Pajak)
              </div>
              {matchedHs.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  className="cmd-item"
                  onClick={() => {
                    onUseHsCode(h);
                    onClose();
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <BookOpen size={15} color="#43566d" />
                    <span className="truncate">
                      <span className="mono font-semibold">{h.code}</span> — {h.description}
                    </span>
                  </span>
                  <span className="badge badge-teal">Hitung</span>
                </button>
              ))}
            </div>
          )}

          {matchedPartners.length > 0 && (
            <div>
              <div className="nav-group-label" style={{ paddingTop: 6, color: '#64768c' }}>
                Relasi &amp; Importir
              </div>
              {matchedPartners.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="cmd-item"
                  onClick={() => {
                    onNavigate('partners');
                    onClose();
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <Users size={15} color="#43566d" />
                    <span className="truncate">
                      <strong>{p.name}</strong> • {p.city}
                    </span>
                  </span>
                  <span className="badge badge-slate">{p.type}</span>
                </button>
              ))}
            </div>
          )}

          {matchedShipments.length === 0 && matchedHs.length === 0 && matchedPartners.length === 0 && (
            <div className="empty-state" style={{ padding: '28px 16px' }}>
              <p className="text-sm">Tidak ada hasil untuk &ldquo;{query}&rdquo;.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { Copy, MessageSquare } from 'lucide-react';
import type { Shipment } from '../types/exim';
import { CHECKLIST_TEMPLATES } from '../data/seedData';
import { copyToClipboard, getChecklistProgress } from '../lib/format';
import { buildMissingDocsWaMessage } from '../lib/whatsapp';
import { LaneBadge, StatusBadge } from './StatusBadge';

interface ChecklistViewProps {
  shipments: Shipment[];
  onToggleChecklist: (shipmentId: string, itemId: string) => void;
  onNotify: (msg: string) => void;
}

export function ChecklistView({ shipments, onToggleChecklist, onNotify }: ChecklistViewProps) {
  const active = shipments.filter((s) => s.status !== 'DONE');
  const [selectedId, setSelectedId] = useState<string>(active[0]?.id ?? shipments[0]?.id ?? '');
  const [mode, setMode] = useState<'shipment' | 'templates'>('shipment');

  const selected = shipments.find((s) => s.id === selectedId) ?? active[0] ?? shipments[0];

  const handleCopyMissing = async (s: Shipment) => {
    await copyToClipboard(buildMissingDocsWaMessage(s));
    onNotify('Pesan request kekurangan dokumen disalin (siap kirim WA).');
  };

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Checklist Dokumen &amp; Kepatuhan Lartas</h1>
          <p className="page-subtitle">
            Pastikan kelengkapan PIB/PEB, syarat keabsahan SKA/FTA, dan perizinan Lartas sebelum submit ke CEISA 4.0.
          </p>
        </div>
        <div className="tabs">
          <button
            type="button"
            className={`tab-btn ${mode === 'shipment' ? 'active' : ''}`}
            onClick={() => setMode('shipment')}
          >
            Per Shipment
          </button>
          <button
            type="button"
            className={`tab-btn ${mode === 'templates' ? 'active' : ''}`}
            onClick={() => setMode('templates')}
          >
            Template Standar
          </button>
        </div>
      </div>

      {mode === 'shipment' ? (
        <div className="grid-overview">
          {/* Shipment selector list */}
          <section className="surface">
            <div className="surface-header">
              <h2 className="surface-title">Pilih Shipment</h2>
              <span className="text-xs text-muted">{shipments.length} dok</span>
            </div>
            <div>
              {shipments.map((s) => {
                const prog = getChecklistProgress(s);
                const isSel = selected?.id === s.id;
                return (
                  <div
                    key={s.id}
                    className="watch-item"
                    style={{
                      backgroundColor: isSel ? 'var(--teal-50)' : undefined,
                      cursor: 'pointer',
                    }}
                    onClick={() => setSelectedId(s.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setSelectedId(s.id);
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="font-semibold text-sm truncate">{s.importerName}</div>
                      <div className="text-xs text-muted truncate">
                        {s.docType} • {s.containerNo || s.blAwb}
                      </div>
                      <div className="progress-track" style={{ marginTop: 6, height: 5 }}>
                        <div
                          className={`progress-fill ${prog.pct === 100 ? 'green' : ''}`}
                          style={{ width: `${prog.pct}%` }}
                        />
                      </div>
                    </div>
                    <span className={`badge mono ${prog.pct === 100 ? 'badge-green' : 'badge-amber'}`}>
                      {prog.done}/{prog.total}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Active Checklist detail */}
          {selected ? (
            <section className="surface">
              <div className="surface-header" style={{ flexWrap: 'wrap' }}>
                <div style={{ minWidth: 0 }}>
                  <div className="row-gap" style={{ gap: 6, marginBottom: 4 }}>
                    <span className="badge badge-teal">{selected.docType}</span>
                    <LaneBadge lane={selected.lane} />
                    <StatusBadge status={selected.status} />
                  </div>
                  <h2 className="surface-title" style={{ fontSize: '1.02rem' }}>
                    {selected.importerName} — {selected.commodity}
                  </h2>
                </div>
                <button
                  type="button"
                  className="btn btn-teal btn-sm"
                  onClick={() => handleCopyMissing(selected)}
                >
                  <MessageSquare size={14} />
                  Copy Kekurangan (WA)
                </button>
              </div>
              <div>
                {selected.checklist.map((item) => (
                  <label key={item.id} className="check-row" style={{ cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      className="check-box"
                      checked={item.checked}
                      onChange={() => onToggleChecklist(selected.id, item.id)}
                    />
                    <div style={{ flex: 1 }}>
                      <div
                        className="text-sm font-medium"
                        style={{
                          textDecoration: item.checked ? 'line-through' : 'none',
                          color: item.checked ? 'var(--text-muted)' : 'var(--text-primary)',
                        }}
                      >
                        {item.label}
                      </div>
                      <div className="row-gap" style={{ gap: 6, marginTop: 3 }}>
                        <span className="badge badge-slate" style={{ fontSize: '0.64rem', padding: '1px 6px' }}>
                          {item.category.replace('_', ' ')}
                        </span>
                        {item.required && (
                          <span className="text-xs text-muted">Wajib</span>
                        )}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </section>
          ) : (
            <div className="surface empty-state">Pilih shipment untuk melihat checklist.</div>
          )}
        </div>
      ) : (
        <div className="grid-2">
          {CHECKLIST_TEMPLATES.map((tpl) => (
            <section key={tpl.id} className="surface">
              <div className="surface-header">
                <div>
                  <div className="row-gap" style={{ gap: 6, marginBottom: 4 }}>
                    <span className={`badge ${tpl.direction === 'import' ? 'badge-teal' : 'badge-blue'}`}>
                      {tpl.direction === 'import' ? 'IMPOR' : 'EKSPOR'}
                    </span>
                    <span className="text-xs text-muted">{tpl.items.length} item</span>
                  </div>
                  <h2 className="surface-title">{tpl.name}</h2>
                  <p className="text-xs text-muted" style={{ marginTop: 2 }}>
                    {tpl.description}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={async () => {
                    const txt = [
                      `*CHECKLIST: ${tpl.name}*`,
                      ...tpl.items.map((i, idx) => `${idx + 1}. [ ] ${i.label}${i.required ? ' (Wajib)' : ''}`),
                    ].join('\n');
                    await copyToClipboard(txt);
                    onNotify(`Template "${tpl.name}" disalin.`);
                  }}
                >
                  <Copy size={13} />
                  Salin
                </button>
              </div>
              <div>
                {tpl.items.map((item, idx) => (
                  <div key={idx} className="check-row" style={{ padding: '9px 18px' }}>
                    <span className="mono text-xs text-muted" style={{ width: 20 }}>{idx + 1}.</span>
                    <span className="text-sm" style={{ flex: 1 }}>{item.label}</span>
                    {item.required && (
                      <span className="badge badge-slate" style={{ fontSize: '0.64rem' }}>Wajib</span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

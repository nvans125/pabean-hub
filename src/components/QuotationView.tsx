import { MessageSquare, Plus, Printer, Trash2 } from 'lucide-react';
import type { CompanyProfile, QuotationDraft, QuotationItem } from '../types/exim';
import { copyToClipboard, formatDateId, formatIdr, generateId } from '../lib/format';
import { buildQuotationWaText } from '../lib/whatsapp';

interface QuotationViewProps {
  company: CompanyProfile;
  draft: QuotationDraft;
  onUpdateDraft: (draft: QuotationDraft) => void;
  onNotify: (msg: string) => void;
}

export function QuotationView({ company, draft, onUpdateDraft, onNotify }: QuotationViewProps) {
  const subtotal = draft.items.reduce((sum, i) => sum + i.qty * i.unitPriceIdr, 0);
  const taxableSubtotal = draft.items
    .filter((i) => i.taxable)
    .reduce((sum, i) => sum + i.qty * i.unitPriceIdr, 0);
  const ppnJasa = draft.applyPpnJasa ? Math.round(taxableSubtotal * 0.11) : 0;
  const grandTotal = subtotal + ppnJasa;

  const updateItem = (id: string, patch: Partial<QuotationItem>) => {
    onUpdateDraft({
      ...draft,
      items: draft.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    });
  };

  const addItem = () => {
    onUpdateDraft({
      ...draft,
      items: [
        ...draft.items,
        {
          id: generateId('qt'),
          group: 'KEPABEANAN',
          description: 'Biaya Jasa Tambahan',
          unit: 'shipment',
          qty: 1,
          unitPriceIdr: 500000,
          taxable: true,
        },
      ],
    });
  };

  return (
    <div className="stack-lg">
      <div className="page-header no-print" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Penawaran &amp; Estimasi Jasa PPJK</h1>
          <p className="page-subtitle">
            Susun rincian biaya jasa kepabeanan, trucking, dan estimasi at-cost pelabuhan siap cetak PDF atau kirim WhatsApp.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-teal"
            onClick={async () => {
              await copyToClipboard(buildQuotationWaText(draft, company.name));
              onNotify('Ringkasan penawaran disalin (siap kirim WA).');
            }}
          >
            <MessageSquare size={15} />
            Salin WA
          </button>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={15} />
            Cetak / Simpan PDF
          </button>
        </div>
      </div>

      <div className="stack-lg">
        {/* Editor */}
        <div className="stack-md no-print">
          <section className="surface surface-pad stack-md">
            <h2 className="surface-title">Informasi Dokumen &amp; Klien</h2>
            <div className="form-grid-3">
              <div className="field">
                <label className="field-label">No. Penawaran</label>
                <input
                  className="input mono"
                  value={draft.quoteNo}
                  onChange={(e) => onUpdateDraft({ ...draft, quoteNo: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field-label">Tanggal</label>
                <input
                  type="date"
                  className="input"
                  value={draft.date}
                  onChange={(e) => onUpdateDraft({ ...draft, date: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field-label">Masa Berlaku (hari)</label>
                <input
                  type="number"
                  min="1"
                  className="input mono"
                  value={draft.validDays}
                  onChange={(e) => onUpdateDraft({ ...draft, validDays: Number(e.target.value) || 14 })}
                />
              </div>
            </div>
            <div className="form-grid-2">
              <div className="field">
                <label className="field-label">Nama Klien / Importir</label>
                <input
                  className="input"
                  value={draft.clientName}
                  onChange={(e) => onUpdateDraft({ ...draft, clientName: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field-label">PIC Klien</label>
                <input
                  className="input"
                  value={draft.clientPic}
                  onChange={(e) => onUpdateDraft({ ...draft, clientPic: e.target.value })}
                />
              </div>
            </div>
            <div className="form-grid-3">
              <div className="field">
                <label className="field-label">Referensi (B/L / AWB)</label>
                <input
                  className="input mono"
                  value={draft.referenceNo}
                  onChange={(e) => onUpdateDraft({ ...draft, referenceNo: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field-label">Rute</label>
                <input
                  className="input"
                  value={draft.route}
                  onChange={(e) => onUpdateDraft({ ...draft, route: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field-label">Ukuran / Dokumen</label>
                <input
                  className="input"
                  value={draft.containerInfo}
                  onChange={(e) => onUpdateDraft({ ...draft, containerInfo: e.target.value })}
                />
              </div>
            </div>
          </section>

          <section className="surface">
            <div className="surface-header">
              <h2 className="surface-title">Rincian Biaya ({draft.items.length} baris)</h2>
              <button type="button" className="btn btn-secondary btn-sm" onClick={addItem}>
                <Plus size={14} />
                Tambah Baris
              </button>
            </div>
            <div>
              {draft.items.map((item) => (
                <div key={item.id} className="item-editor-row">
                  <div style={{ display: 'flex', gap: 10, alignItems: 'end', flexWrap: 'wrap' }}>
                    <div className="field" style={{ flex: '2 1 260px' }}>
                      <label className="field-label">Deskripsi Biaya</label>
                      <input
                        className="input input-sm"
                        value={item.description}
                        onChange={(e) => updateItem(item.id, { description: e.target.value })}
                      />
                    </div>
                    <div className="field" style={{ width: 84 }}>
                      <label className="field-label">Qty</label>
                      <input
                        type="number"
                        min="1"
                        className="input input-sm mono"
                        value={item.qty}
                        onChange={(e) => updateItem(item.id, { qty: Number(e.target.value) || 0 })}
                      />
                    </div>
                    <div className="field" style={{ width: 120 }}>
                      <label className="field-label">Satuan</label>
                      <input
                        className="input input-sm"
                        value={item.unit}
                        onChange={(e) => updateItem(item.id, { unit: e.target.value })}
                      />
                    </div>
                    <div className="field" style={{ width: 155 }}>
                      <label className="field-label">Tarif (IDR)</label>
                      <input
                        type="number"
                        min="0"
                        step="50000"
                        className="input input-sm mono"
                        value={item.unitPriceIdr}
                        onChange={(e) =>
                          updateItem(item.id, { unitPriceIdr: Number(e.target.value) || 0 })
                        }
                      />
                    </div>
                    <label
                      className="text-xs text-secondary"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        height: 31,
                        whiteSpace: 'nowrap',
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        className="check-box"
                        style={{ marginTop: 0 }}
                        checked={item.taxable}
                        onChange={(e) => updateItem(item.id, { taxable: e.target.checked })}
                      />
                      PPN
                    </label>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      style={{ height: 31, width: 31 }}
                      onClick={() =>
                        onUpdateDraft({
                          ...draft,
                          items: draft.items.filter((x) => x.id !== item.id),
                        })
                      }
                      aria-label="Hapus baris"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="surface-body stack-sm" style={{ borderTop: '1px solid var(--border-subtle)' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.83rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  className="check-box"
                  style={{ marginTop: 0 }}
                  checked={draft.applyPpnJasa}
                  onChange={(e) => onUpdateDraft({ ...draft, applyPpnJasa: e.target.checked })}
                />
                Terapkan PPN Jasa 11% untuk item kena pajak (tidak termasuk at-cost / reimburse)
              </label>
              <div className="field">
                <label className="field-label">Syarat &amp; Ketentuan</label>
                <textarea
                  className="textarea"
                  value={draft.notes}
                  onChange={(e) => onUpdateDraft({ ...draft, notes: e.target.value })}
                />
              </div>
            </div>
          </section>
        </div>

        {/* Live Printable Document Preview */}
        <article className="quote-paper print-sheet" style={{ width: '100%', maxWidth: 860, margin: '0 auto' }}>
          <div className="row-between" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <div>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--navy-900)' }}>
                {company.name}
              </h2>
              <p className="text-xs text-muted">{company.tagline}</p>
              <p className="text-xs text-muted" style={{ marginTop: 4 }}>
                {company.address}
              </p>
              <p className="text-xs text-muted mono">
                Izin PPJK: {company.ppjkLicense} • NPWP: {company.npwp}
              </p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="text-xs font-semibold" style={{ letterSpacing: '0.08em', color: 'var(--teal-700)' }}>
                PENAWARAN BIAYA
              </div>
              <div className="mono text-sm font-semibold">{draft.quoteNo}</div>
              <div className="text-xs text-muted">{formatDateId(draft.date)}</div>
            </div>
          </div>

          <div className="quote-divider" />

          <div className="form-grid-2" style={{ marginBottom: 18, fontSize: '0.82rem', alignItems: 'start' }}>
            <div>
              <div className="text-xs text-muted">Ditujukan kepada</div>
              <div className="font-semibold">{draft.clientName || '—'}</div>
              <div className="text-xs text-secondary">u.p. {draft.clientPic || '—'}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="text-xs text-muted">Detail Shipment</div>
              <div className="font-semibold">{draft.route}</div>
              <div className="text-xs text-secondary">
                {draft.containerInfo} • {draft.referenceNo}
              </div>
            </div>
          </div>

          <div className="table-wrap" style={{ marginBottom: 14 }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Uraian Biaya</th>
                  <th className="num" style={{ whiteSpace: 'nowrap' }}>Qty</th>
                  <th className="num" style={{ whiteSpace: 'nowrap' }}>Tarif</th>
                  <th className="num" style={{ whiteSpace: 'nowrap' }}>Jumlah</th>
                </tr>
              </thead>
              <tbody>
                {draft.items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="text-xs font-medium">{item.description}</div>
                      {!item.taxable && (
                        <div className="text-xs text-muted" style={{ fontSize: '0.68rem' }}>
                          At-cost / Non-PPN Jasa
                        </div>
                      )}
                    </td>
                    <td className="num text-xs mono" style={{ whiteSpace: 'nowrap' }}>
                      {item.qty} {item.unit}
                    </td>
                    <td className="num text-xs mono" style={{ whiteSpace: 'nowrap' }}>
                      {formatIdr(item.unitPriceIdr)}
                    </td>
                    <td className="num text-xs mono font-semibold" style={{ whiteSpace: 'nowrap' }}>
                      {formatIdr(item.qty * item.unitPriceIdr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ marginLeft: 'auto', maxWidth: 320 }}>
            <div className="summary-row text-xs">
              <span className="text-secondary">Subtotal</span>
              <span className="mono">{formatIdr(subtotal)}</span>
            </div>
            {draft.applyPpnJasa && (
              <div className="summary-row text-xs">
                <span className="text-secondary">PPN Jasa (11%)</span>
                <span className="mono">{formatIdr(ppnJasa)}</span>
              </div>
            )}
            <div className="summary-row total">
              <span>Total Estimasi</span>
              <span className="mono" style={{ color: 'var(--teal-700)' }}>
                {formatIdr(grandTotal)}
              </span>
            </div>
          </div>

          <div className="divider-line" />
          <div className="text-xs text-muted stack-sm" style={{ gap: 4 }}>
            <p>{draft.notes}</p>
            <p>
              <strong>Masa berlaku:</strong> {draft.validDays} hari sejak tanggal penawaran.
            </p>
            <p>
              <strong>Pembayaran:</strong> {company.bankInfo}
            </p>
            <p>
              <strong>Kontak:</strong> {company.phone} • {company.email}
            </p>
          </div>
        </article>
      </div>
    </div>
  );
}

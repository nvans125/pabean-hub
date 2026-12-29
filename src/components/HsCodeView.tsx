import { useMemo, useState } from 'react';
import { Calculator, Info, Plus, Search, Trash2, X } from 'lucide-react';
import type { HsCodeEntry } from '../types/exim';
import { generateId } from '../lib/format';

interface HsCodeViewProps {
  hsCodes: HsCodeEntry[];
  onUseInCalculator: (entry: HsCodeEntry) => void;
  onSaveHsCode: (entry: HsCodeEntry) => Promise<boolean> | boolean | void;
  onDeleteHsCode: (id: string) => Promise<void> | void;
  onNotify: (msg: string) => void;
}

export function HsCodeView({
  hsCodes,
  onUseInCalculator,
  onSaveHsCode,
  onDeleteHsCode,
  onNotify,
}: HsCodeViewProps) {
  const [query, setQuery] = useState('');
  const [lartasOnly, setLartasOnly] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  // Add HS modal state
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Umum');
  const [bmMfn, setBmMfn] = useState('10');
  const [bmFta, setBmFta] = useState('0');
  const [ftaScheme, setFtaScheme] = useState('ACFTA (Form E)');
  const [bmt, setBmt] = useState('0');
  const [isLartas, setIsLartas] = useState(false);
  const [lartasText, setLartasText] = useState('');
  const [notes, setNotes] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return hsCodes.filter((h) => {
      if (lartasOnly && !h.isLartas) return false;
      if (!q) return true;
      return [h.code, h.description, h.category, h.lartasAgencies.join(' '), h.notes]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [hsCodes, query, lartasOnly]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !description.trim()) return;
    const ok = await onSaveHsCode({
      id: generateId('hs'),
      code: code.trim(),
      description: description.trim(),
      category: category.trim() || 'Umum',
      bmMfn: Number(bmMfn) || 0,
      bmFta: Number(bmFta) || 0,
      ftaScheme: ftaScheme.trim() || 'FTA',
      bmt: Number(bmt) || 0,
      ppn: 11,
      pph22Api: 2.5,
      pph22NonApi: 7.5,
      isLartas,
      lartasAgencies: lartasText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      requiredDocs: ['Commercial Invoice', 'Packing List'],
      notes: notes.trim(),
      isCustom: true,
    });
    if (ok === false) return;
    setModalOpen(false);
    setCode('');
    setDescription('');
    setLartasText('');
    setNotes('');
    onNotify('HS Code disimpan.');
  };

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Referensi HS Code &amp; Lartas (BTKI)</h1>
          <p className="page-subtitle">
            Katalog contoh &amp; master HS Code internal perusahaan Anda. Klik &ldquo;Hitung&rdquo; untuk memuat tarif langsung ke kalkulator.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
          <Plus size={15} />
          Tambah HS Code
        </button>
      </div>

      <div className="notice notice-teal">
        <Info size={16} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>
          Data bawaan merupakan contoh umum untuk referensi kerja cepat. Selalu lakukan pengecekan final kode HS 8 digit, tarif BTKI 2022, dan ketentuan Lartas resmi melalui <strong>INSW (insw.go.id)</strong> atau aplikasi CEISA.
        </span>
      </div>

      <section className="surface">
        <div className="toolbar">
          <div className="toolbar-search">
            <Search size={15} className="toolbar-search-icon" aria-hidden="true" />
            <input
              id="hs-search-input"
              className="input input-sm"
              placeholder="Cari HS Code, komoditas, atau instansi Lartas..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <label className="text-sm text-secondary" style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer' }}>
            <input
              type="checkbox"
              className="check-box"
              style={{ marginTop: 0 }}
              checked={lartasOnly}
              onChange={(e) => setLartasOnly(e.target.checked)}
            />
            Hanya Barang Lartas
          </label>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>HS Code</th>
                <th>Uraian Barang &amp; Catatan</th>
                <th className="num">BM MFN</th>
                <th className="num">BM FTA</th>
                <th className="num">BMT</th>
                <th>Status Lartas</th>
                <th className="num">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">Tidak ada HS Code yang cocok.</div>
                  </td>
                </tr>
              ) : (
                filtered.map((h) => (
                  <tr key={h.id}>
                    <td>
                      <div className="mono font-semibold">{h.code}</div>
                      <div className="text-xs text-muted">{h.category}</div>
                    </td>
                    <td style={{ maxWidth: 340 }}>
                      <div className="font-medium text-sm">{h.description}</div>
                      {h.notes && <div className="text-xs text-muted" style={{ marginTop: 2 }}>{h.notes}</div>}
                    </td>
                    <td className="num mono font-medium">{h.bmMfn}%</td>
                    <td className="num">
                      <div className="mono font-semibold" style={{ color: 'var(--teal-700)' }}>{h.bmFta}%</div>
                      <div className="text-xs text-muted">{h.ftaScheme}</div>
                    </td>
                    <td className="num mono">{h.bmt > 0 ? `${h.bmt}%` : '—'}</td>
                    <td>
                      {h.isLartas ? (
                        <div className="stack-sm" style={{ gap: 4 }}>
                          <span className="badge badge-red" style={{ width: 'fit-content' }}>Lartas</span>
                          <span className="text-xs text-muted">{h.lartasAgencies.join(', ')}</span>
                        </div>
                      ) : (
                        <span className="badge badge-green">Bebas Lartas</span>
                      )}
                    </td>
                    <td className="num">
                      <div className="row-gap" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onUseInCalculator(h)}
                        >
                          <Calculator size={13} />
                          Hitung
                        </button>
                        {h.isCustom && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon"
                            onClick={() => onDeleteHsCode(h.id)}
                            aria-label="Hapus HS Code"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modalOpen && (
        <div className="overlay" onClick={() => setModalOpen(false)} role="dialog" aria-modal="true">
          <form className="modal" style={{ maxWidth: 560 }} onSubmit={handleSubmit} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="surface-title">Tambah Master HS Code</h2>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body stack-md">
              <div className="form-grid-2">
                <div className="field">
                  <label className="field-label">Kode HS (8 digit) *</label>
                  <input className="input mono" required placeholder="8471.30.20" value={code} onChange={(e) => setCode(e.target.value)} />
                </div>
                <div className="field">
                  <label className="field-label">Kategori</label>
                  <input className="input" placeholder="Mesin Industri / Elektronik" value={category} onChange={(e) => setCategory(e.target.value)} />
                </div>
              </div>
              <div className="field">
                <label className="field-label">Uraian Barang *</label>
                <input className="input" required value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
              <div className="form-grid-4">
                <div className="field">
                  <label className="field-label">BM MFN (%)</label>
                  <input type="number" step="0.5" min="0" className="input mono" value={bmMfn} onChange={(e) => setBmMfn(e.target.value)} />
                </div>
                <div className="field">
                  <label className="field-label">BM FTA (%)</label>
                  <input type="number" step="0.5" min="0" className="input mono" value={bmFta} onChange={(e) => setBmFta(e.target.value)} />
                </div>
                <div className="field">
                  <label className="field-label">BMT (%)</label>
                  <input type="number" step="0.5" min="0" className="input mono" value={bmt} onChange={(e) => setBmt(e.target.value)} />
                </div>
                <div className="field">
                  <label className="field-label">Skema SKA</label>
                  <input className="input" value={ftaScheme} onChange={(e) => setFtaScheme(e.target.value)} />
                </div>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.83rem', cursor: 'pointer' }}>
                <input type="checkbox" className="check-box" style={{ marginTop: 0 }} checked={isLartas} onChange={(e) => setIsLartas(e.target.checked)} />
                Termasuk barang Lartas (perlu PI / LS / BPOM / SNI / Karantina)
              </label>
              {isLartas && (
                <div className="field">
                  <label className="field-label">Instansi Pengawas (pisahkan koma)</label>
                  <input className="input" placeholder="Kemendag (PI/LS), BPOM (SKI)" value={lartasText} onChange={(e) => setLartasText(e.target.value)} />
                </div>
              )}
              <div className="field">
                <label className="field-label">Catatan Internal</label>
                <textarea className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Batal</button>
              <button type="submit" className="btn btn-primary">Simpan HS Code</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

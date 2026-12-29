import { useMemo, useState } from 'react';
import { Copy, Plus, Search, Trash2, X } from 'lucide-react';
import type { Partner, PartnerType } from '../types/exim';
import { copyToClipboard, generateId } from '../lib/format';

interface PartnersViewProps {
  partners: Partner[];
  onSavePartner: (partner: Partner) => void;
  onDeletePartner: (id: string) => void;
  onNotify: (msg: string) => void;
}

const TYPE_LABEL: Record<PartnerType, string> = {
  IMPORTIR: 'Importir / Klien',
  SUPPLIER: 'Supplier / Buyer',
  FORWARDER: 'Forwarder / Trucking',
  PPJK_AGENT: 'Agen PPJK',
};

export function PartnersView({
  partners,
  onSavePartner,
  onDeletePartner,
  onNotify,
}: PartnersViewProps) {
  const [filterType, setFilterType] = useState<PartnerType | 'ALL'>('ALL');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Partner | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [type, setType] = useState<PartnerType>('IMPORTIR');
  const [name, setName] = useState('');
  const [pic, setPic] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('Indonesia');
  const [npwp, setNpwp] = useState('');
  const [nib, setNib] = useState('');
  const [apiType, setApiType] = useState<'API-U' | 'API-P' | 'N/A'>('API-U');
  const [statusTag, setStatusTag] = useState<'MITA' | 'AEO' | 'PRIORITAS' | 'REGULER'>('REGULER');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  const openNew = () => {
    setEditing(null);
    setType('IMPORTIR');
    setName('');
    setPic('');
    setPhone('');
    setEmail('');
    setCity('');
    setCountry('Indonesia');
    setNpwp('');
    setNib('');
    setApiType('API-U');
    setStatusTag('REGULER');
    setAddress('');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (p: Partner) => {
    setEditing(p);
    setType(p.type);
    setName(p.name);
    setPic(p.pic);
    setPhone(p.phone);
    setEmail(p.email);
    setCity(p.city);
    setCountry(p.country);
    setNpwp(p.npwp ?? '');
    setNib(p.nib ?? '');
    setApiType(p.apiType ?? 'N/A');
    setStatusTag(p.statusTag ?? 'REGULER');
    setAddress(p.address);
    setNotes(p.notes);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSavePartner({
      id: editing?.id ?? generateId('prt'),
      type,
      name: name.trim(),
      pic: pic.trim(),
      phone: phone.trim(),
      email: email.trim(),
      city: city.trim(),
      country: country.trim(),
      npwp: npwp.trim() || undefined,
      nib: nib.trim() || undefined,
      apiType: type === 'IMPORTIR' ? apiType : undefined,
      statusTag: type === 'IMPORTIR' ? statusTag : undefined,
      address: address.trim(),
      notes: notes.trim(),
    });
    setModalOpen(false);
    onNotify(editing ? 'Data relasi diperbarui.' : 'Relasi baru ditambahkan.');
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return partners.filter((p) => {
      if (filterType !== 'ALL' && p.type !== filterType) return false;
      if (!q) return true;
      return [p.name, p.pic, p.city, p.country, p.npwp ?? '', p.nib ?? '', p.email]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [partners, filterType, query]);

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Direktori Relasi, Importir &amp; Vendor</h1>
          <p className="page-subtitle">
            Simpan data NPWP, NIB, status API/MITA/AEO, kontak supplier luar negeri, dan forwarder rekanan.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openNew}>
          <Plus size={15} />
          Tambah Relasi
        </button>
      </div>

      <section className="surface">
        <div className="toolbar">
          <div className="tabs">
            <button
              type="button"
              className={`tab-btn ${filterType === 'ALL' ? 'active' : ''}`}
              onClick={() => setFilterType('ALL')}
            >
              Semua ({partners.length})
            </button>
            <button
              type="button"
              className={`tab-btn ${filterType === 'IMPORTIR' ? 'active' : ''}`}
              onClick={() => setFilterType('IMPORTIR')}
            >
              Importir
            </button>
            <button
              type="button"
              className={`tab-btn ${filterType === 'SUPPLIER' ? 'active' : ''}`}
              onClick={() => setFilterType('SUPPLIER')}
            >
              Supplier
            </button>
            <button
              type="button"
              className={`tab-btn ${filterType === 'FORWARDER' ? 'active' : ''}`}
              onClick={() => setFilterType('FORWARDER')}
            >
              Forwarder
            </button>
          </div>
          <div className="toolbar-search">
            <Search size={15} className="toolbar-search-icon" aria-hidden="true" />
            <input
              className="input input-sm"
              placeholder="Cari nama perusahaan, PIC, NPWP, NIB..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Perusahaan &amp; Tipe</th>
                <th>PIC &amp; Kontak</th>
                <th>Lokasi</th>
                <th>Legalitas (NPWP / NIB / API)</th>
                <th>Catatan</th>
                <th className="num">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">Tidak ada relasi ditemukan.</div>
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id}>
                    <td style={{ maxWidth: 240 }}>
                      <div className="font-semibold truncate">{p.name}</div>
                      <div className="row-gap" style={{ gap: 5, marginTop: 3 }}>
                        <span className="badge badge-slate" style={{ fontSize: '0.66rem' }}>
                          {TYPE_LABEL[p.type]}
                        </span>
                        {p.statusTag && p.statusTag !== 'REGULER' && (
                          <span className={`badge ${p.statusTag === 'MITA' || p.statusTag === 'AEO' ? 'badge-blue' : 'badge-teal'}`} style={{ fontSize: '0.66rem' }}>
                            {p.statusTag}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="text-sm font-medium">{p.pic || '—'}</div>
                      <div className="text-xs text-muted">{p.phone}</div>
                      <div className="text-xs text-muted">{p.email}</div>
                    </td>
                    <td>
                      <div className="text-sm">{p.city}</div>
                      <div className="text-xs text-muted">{p.country}</div>
                    </td>
                    <td>
                      {p.npwp ? (
                        <div className="stack-sm" style={{ gap: 3 }}>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm mono"
                            style={{ height: 22, padding: '0 4px', justifyContent: 'flex-start', fontSize: '0.73rem' }}
                            onClick={async () => {
                              await copyToClipboard(p.npwp ?? '');
                              onNotify(`NPWP ${p.name} disalin.`);
                            }}
                          >
                            {p.npwp} <Copy size={11} />
                          </button>
                          {p.nib && (
                            <span className="mono text-xs text-muted">
                              NIB: {p.nib} {p.apiType && p.apiType !== 'N/A' ? `• ${p.apiType}` : ''}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-muted">—</span>
                      )}
                    </td>
                    <td style={{ maxWidth: 220 }}>
                      <p className="text-xs text-muted">{p.notes || '—'}</p>
                    </td>
                    <td className="num">
                      <div className="row-gap" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEdit(p)}>
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          onClick={() => onDeletePartner(p.id)}
                          aria-label="Hapus relasi"
                        >
                          <Trash2 size={14} />
                        </button>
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
          <form className="modal" style={{ maxWidth: 600 }} onSubmit={handleSubmit} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="surface-title">{editing ? 'Edit Relasi' : 'Tambah Relasi Baru'}</h2>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body stack-md">
              <div className="form-grid-2">
                <div className="field">
                  <label className="field-label">Tipe Relasi</label>
                  <select className="select" value={type} onChange={(e) => setType(e.target.value as PartnerType)}>
                    {(Object.keys(TYPE_LABEL) as PartnerType[]).map((k) => (
                      <option key={k} value={k}>{TYPE_LABEL[k]}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label className="field-label">Nama Perusahaan *</label>
                  <input className="input" required value={name} onChange={(e) => setName(e.target.value)} />
                </div>
              </div>
              <div className="form-grid-3">
                <div className="field">
                  <label className="field-label">PIC</label>
                  <input className="input" value={pic} onChange={(e) => setPic(e.target.value)} />
                </div>
                <div className="field">
                  <label className="field-label">No. Telp / WA</label>
                  <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
                <div className="field">
                  <label className="field-label">Email</label>
                  <input type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
              </div>
              <div className="form-grid-2">
                <div className="field">
                  <label className="field-label">Kota</label>
                  <input className="input" value={city} onChange={(e) => setCity(e.target.value)} />
                </div>
                <div className="field">
                  <label className="field-label">Negara</label>
                  <input className="input" value={country} onChange={(e) => setCountry(e.target.value)} />
                </div>
              </div>
              <div className="form-grid-4">
                <div className="field" style={{ gridColumn: 'span 2' }}>
                  <label className="field-label">NPWP</label>
                  <input className="input mono" value={npwp} onChange={(e) => setNpwp(e.target.value)} />
                </div>
                <div className="field" style={{ gridColumn: 'span 2' }}>
                  <label className="field-label">NIB</label>
                  <input className="input mono" value={nib} onChange={(e) => setNib(e.target.value)} />
                </div>
              </div>
              {type === 'IMPORTIR' && (
                <div className="form-grid-2">
                  <div className="field">
                    <label className="field-label">Jenis API</label>
                    <select className="select" value={apiType} onChange={(e) => setApiType(e.target.value as 'API-U' | 'API-P' | 'N/A')}>
                      <option value="API-U">API-U (Umum)</option>
                      <option value="API-P">API-P (Produsen)</option>
                      <option value="N/A">Tidak Ada</option>
                    </select>
                  </div>
                  <div className="field">
                    <label className="field-label">Status Jalur / Prioritas</label>
                    <select className="select" value={statusTag} onChange={(e) => setStatusTag(e.target.value as 'MITA' | 'AEO' | 'PRIORITAS' | 'REGULER')}>
                      <option value="REGULER">Reguler</option>
                      <option value="PRIORITAS">Prioritas</option>
                      <option value="MITA">MITA Kepabeanan</option>
                      <option value="AEO">AEO</option>
                    </select>
                  </div>
                </div>
              )}
              <div className="field">
                <label className="field-label">Alamat</label>
                <input className="input" value={address} onChange={(e) => setAddress(e.target.value)} />
              </div>
              <div className="field">
                <label className="field-label">Catatan</label>
                <textarea className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Batal</button>
              <button type="submit" className="btn btn-primary">Simpan</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

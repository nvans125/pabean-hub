# Pabean Hub

Workspace operasional **Export-Import** untuk **PPJK** (Pengusaha Pengurusan Jasa Kepabeanan) dan **Importir Indonesia**. Dibangun dengan React, TypeScript, Vite, dan Vanilla CSS — ringan, responsif, dan langsung siap dipakai secara offline-first.

## Fitur Utama

### Operasional Kepabeanan
- **Ringkasan Operasional** — KPI shipment aktif (Impor/Ekspor), pengawasan batas *free time* demurrage, estimasi pungutan belum lunas, dan distribusi jalur kepabeanan (Hijau, Kuning, Merah, MITA/AEO).
- **Tracking Shipment PIB / PEB** — Kelola dokumen `PIB 2.0`, `BC 2.3`, `BC 1.6`, `PEB 3.0`, `BC 2.5`, dan `BC 4.0` lengkap dengan No. Aju 26 digit CEISA, Nopen, B/L atau AWB, nomor kontainer, kode billing, panel detail *slide-over* dengan *stepper* status, serta ekspor CSV ramah Excel (UTF-8 BOM).
- **Checklist Dokumen & Kepatuhan Lartas** — Checklist per shipment yang terhubung dengan template standar (`BC 2.0 Umum`, `SKA/FTA`, `Lartas PI/LS/BPOM/SNI`, `PEB Ekspor`), lengkap dengan tombol salin pesan *Request Kekurangan Dokumen* untuk WhatsApp.
- **Pencarian Cepat (`Ctrl+K`)** — Cari instan No. Aju, B/L, nomor kontainer, HS Code, atau nama importir dari halaman mana pun.

### Kalkulasi & Referensi
- **Kalkulator Bea Masuk, PDRI & Landed Cost** — Mendukung invoice *multi-HS Code* dengan alokasi proporsional *freight* & asuransi berdasarkan Incoterms (`EXW`, `FOB`, `CFR`, `CIF`, `DAP`, `DDP`), pembulatan ke atas Rp 1.000 sesuai konvensi billing DJBC, skema `PPN 11%` / `PPN 12% × DPP 11/12` / `PPN 12%`, `PPh Pasal 22` (`API 2,5%`, `Non-API 7,5%`, `Barang Tertentu`, `SKB`), perbandingan hemat tarif **MFN vs SKA/FTA**, riwayat kalkulasi, cetak PDF, dan format salin WhatsApp.
- **Referensi HS Code (BTKI)** — Katalog contoh HS Code dengan tarif BM MFN/FTA, BMT, indikator Lartas & instansi pengawas, fitur tambah HS Code internal perusahaan, serta tombol muat langsung ke kalkulator.
- **Kalkulator CBM & Kontainer** — Hitung volume karton (m³), berat volumetrik Air Cargo (`÷ 6.000`), *chargeable weight* Sea LCL (`W/M`), dan estimasi utilisasi kontainer `20' GP`, `40' GP`, dan `40' HC`.

### Master Data & Administrasi
- **Direktori Relasi & Importir** — Simpan data NPWP, NIB, jenis API (`API-U`/`API-P`), status MITA/AEO, kontak *supplier*, dan *forwarder* dengan salin NPWP satu klik.
- **Penawaran Biaya Jasa PPJK** — Pembuat *quotation* interaktif (memisahkan biaya jasa kena PPN vs *at-cost / reimburse*) dengan pratinjau cetak PDF dan salin ringkasan WhatsApp.
- **Data & Pengaturan** — Ubah kurs pajak (NDPBM) acuan, profil kop perusahaan, backup/restore penuh berbasis JSON, ekspor CSV shipment, dan reset ke data contoh.

## Catatan Regulasi & Penyimpanan

- **Regulasi & Kurs**: Kurs NDPBM mingguan Kemenkeu, klasifikasi HS Code BTKI 2022, BMT/BMAD/BMTP, dan ketentuan Lartas wajib diverifikasi ulang melalui **INSW (`insw.go.id`)** atau **CEISA 4.0** sebelum submit PIB/PEB.
- **Penyimpanan Data**: Versi ini menyimpan seluruh data secara lokal di browser (`localStorage`). Gunakan fitur **Unduh Backup JSON** di menu *Data & Pengaturan* secara berkala.

## Struktur Proyek

```text
pabean-hub/
├── .github/workflows/ci.yml      # Pipeline CI (typecheck, lint, test, build)
├── public/favicon.svg            # Ikon brand Pabean Hub
├── src/
│   ├── components/               # Seluruh tampilan modul & modal interaktif
│   ├── data/seedData.ts          # Data contoh EXIM Indonesia & template checklist
│   ├── hooks/useEximStore.ts     # State management & sinkronisasi localStorage
│   ├── lib/
│   │   ├── customsMath.ts        # Engine perhitungan Bea Masuk, PDRI & Landed Cost
│   │   ├── cbmMath.ts            # Engine CBM, Air Volumetrik & Sea LCL W/M
│   │   ├── format.ts             # Format IDR/FX, tanggal, free time & ekspor CSV
│   │   ├── storage.ts            # Persistensi localStorage
│   │   ├── whatsapp.ts           # Generator pesan WhatsApp operasional
│   │   └── __tests__/            # Unit test Vitest untuk seluruh engine logika
│   ├── styles/                   # Design system Vanilla CSS (tokens, global, components)
│   └── types/exim.ts             # Tipe TypeScript domain Export-Import
├── index.html
└── package.json
```

## Menjalankan Secara Lokal

Prasyarat: **Node.js 20+** dan **npm**.

```bash
npm install
npm run dev
```

Buka URL lokal yang ditampilkan Vite (default `http://localhost:5173`).

### Perintah Verifikasi

```bash
npm run typecheck   # Cek tipe TypeScript
npm run lint        # Jalankan Oxlint
npm test            # Jalankan unit test Vitest
npm run build       # Build produksi ke folder dist/
```

## Lisensi

Dirilis di bawah [MIT License](./LICENSE).

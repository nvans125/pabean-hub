# Pabean Hub

Aplikasi web **Export-Import** untuk **PPJK** (Pengusaha Pengurusan Jasa Kepabeanan) dan **Importir Indonesia** — lengkap dengan **Tracking Project hingga Closing / Selesai**, checklist dokumen kelengkapan **PIB**, kalkulator **Bea Masuk & PDRI**, **CBM & Kontainer**, referensi **HS Code**, direktori relasi, dan pembuat penawaran jasa PPJK.

- **Live Demo / Web Publik:** https://pabean-eksim.cloud.run (alternatif: https://pabean-hub-578637928596.asia-southeast1.run.app)
- **Versi PHP 8 + SQLite:** Disimpan lengkap pada branch [`php-legacy`](https://github.com/nvans125/pabean-hub/tree/php-legacy)

## Fitur Utama

### Operasional Kepabeanan
- **Tracking Project & Dokumen PIB** — Buat project baru dengan **Nama Project**, kode otomatis (`PRJ-YYYY-XXX`), target closing, tahapan 7 langkah (`Draft Dokumen` → `SPPB / NPE` → `Closing / Selesai`), dan **checklist dokumen kelengkapan PIB** interaktif (centang langsung jika sudah ada, tambah/hapus dokumen kustom, dan tombol **Closing / Selesai**).
- **Ringkasan Operasional** — KPI project aktif (Impor/Ekspor), pengawasan batas *free time* demurrage, estimasi pungutan belum lunas, dan distribusi jalur kepabeanan (Hijau, Kuning, Merah, MITA/AEO, Belum Tetap).
- **Shipment PIB / PEB** — Kelola dokumen `PIB 2.0`, `BC 2.3`, `BC 1.6`, `PEB 3.0`, `BC 2.5`, dan `BC 4.0` lengkap dengan No. Aju 26 digit CEISA, Nopen, B/L atau AWB, nomor kontainer, kode billing, panel detail *slide-over*, salin update WhatsApp, filter pencarian, dan ekspor CSV ramah Excel (UTF-8 BOM).
- **Checklist Dokumen & Lartas** — Template standar (`BC 2.0 Umum`, `SKA/FTA`, `Lartas PI/LS/BPOM/SNI`, `PEB Ekspor`) dan generator pesan WA *Request Kekurangan Dokumen*.
- **Pencarian Cepat (`Ctrl+K`)** — Cari instan nama/kode project, No. Aju, B/L, nomor kontainer, HS Code, atau nama importir.

### Kalkulasi & Referensi
- **Kalkulator Bea Masuk, PDRI & Landed Cost** — Multi-HS Code dengan alokasi proporsional *freight* & asuransi sesuai Incoterms (`EXW`, `FOB`, `CFR`, `CIF`, `DAP`, `DDP`), pembulatan ke atas Rp 1.000, skema `PPN 11%` / `DPP Nilai Lain 11/12` / `PPN 12%`, `PPh Pasal 22`, perbandingan **MFN vs SKA/FTA**, simpan riwayat, cetak PDF, dan salin WA.
- **Referensi HS Code (BTKI)** — Katalog contoh HS Code dengan tarif BM MFN/FTA, BMT, indikator Lartas, CRUD HS Code kustom, dan tombol **Hitung**.
- **Kalkulator CBM & Kontainer** — Volume karton (m³), berat volumetrik Air Cargo (`÷ 6.000`), *chargeable weight* Sea LCL (`W/M`), dan utilisasi kontainer `20' GP`, `40' GP`, dan `40' HC`.

### Master Data & Administrasi
- **Direktori Relasi & Importir** — NPWP, NIB, jenis API (`API-U`/`API-P`), status MITA/AEO, kontak supplier/forwarder, dan salin NPWP satu klik.
- **Penawaran Jasa PPJK** — Pembuat *quotation* memisahkan jasa kena PPN vs *at-cost / reimburse* lengkap dengan pratinjau A4 PDF dan salin WA.
- **Data & Pengaturan** — Kurs pajak (NDPBM) default, profil kop perusahaan, backup/pulihkan JSON, ekspor CSV, dan muat ulang data contoh.

## Arsitektur

- **Frontend:** React 19, TypeScript, Vite, Vanilla CSS
- **Runtime Server:** Node.js (`server.js` static SPA server + `/healthz`)
- **Autentikasi & Data:** Firebase Authentication (Google Sign-In) & Cloud Firestore Enterprise dengan aturan keamanan berbasis pemilik akun (`firestore.rules`)
- **Hosting:** Google Cloud Run (`asia-southeast1`)
- **CI:** GitHub Actions (`.github/workflows/ci.yml`) — `typecheck`, `lint`, `test`, `build`, dan `node --check server.js`

Pengunjung yang belum login dapat meninjau mode pratinjau data contoh (baca saja). Masuk dengan akun Google untuk menyimpan dan menyinkronkan data project Anda secara pribadi.

## Menjalankan Secara Lokal

Prasyarat: **Node.js 22+** (atau Bun 1.2+).

```bash
git clone https://github.com/nvans125/pabean-hub.git
cd pabean-hub
npm install
npm run dev
```

Untuk build produksi lokal:

```bash
npm run typecheck
npm run lint
npm test
npm run build
node server.js
```

## Deploy & Otomasi GitHub (CI/CD)

Saat ini layanan publik berjalan di **Google Cloud Run Starter Tier** (`asia-southeast1`), yang mendukung deploy cepat tanpa billing namun tidak mengaktifkan Cloud Build / GitHub Triggers otomatis.
- Setiap revisi di branch `main` otomatis diverifikasi oleh **GitHub Actions CI**.
- Untuk mengaktifkan deploy otomatis (*push to live*) langsung dari GitHub ke Cloud Run, Anda dapat meningkatkan proyek ke Google Cloud berbayar (*pay-as-you-go*) dan menghubungkan GitHub Trigger / Workload Identity Federation pada workflow deploy.

## Catatan Keamanan & Regulasi

- **Keamanan Data:** Aturan keamanan [`firestore.rules`](./firestore.rules) membatasi seluruh operasi baca/tulis hanya untuk pemilik data (`ownerId == request.auth.uid`) dengan validasi skema dan ukuran field. Lakukan tinjauan keamanan tambahan sebelum membagikan aplikasi untuk skala organisasi besar.
- **Catatan Regulasi:** Kurs NDPBM mingguan Kemenkeu, klasifikasi HS Code BTKI 2022, BMT/BMAD/BMTP, dan ketentuan Lartas wajib diverifikasi ulang melalui **INSW (`insw.go.id`)** atau **CEISA 4.0** sebelum submit PIB/PEB.

## Lisensi

Dirilis di bawah [MIT License](./LICENSE).

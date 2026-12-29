# Pabean Hub (PHP + SQLite)

Aplikasi web **Export-Import** berbasis **PHP 8.1+** dan **SQLite (PDO)** untuk **PPJK** (Pengusaha Pengurusan Jasa Kepabeanan) dan **Importir Indonesia**. Ringan, tanpa dependency framework berat, aman (prepared statements, CSRF token, XSS escaping), dan langsung siap dijalankan di `php -S`, **Laragon**, **XAMPP**, **MAMP**, maupun hosting cPanel/VPS.

## Fitur Utama

### Operasional Kepabeanan
- **Tracking Project hingga Closing** — Tambah/kelola project dengan **Nama Project**, kode otomatis, target closing, tahapan proses dari `Draft Dokumen` → `SPPB / NPE` → `Closing / Selesai`, dan **checklist kelengkapan dokumen PIB** interaktif (centang *real-time* tersimpan ke SQLite via AJAX, tambah/hapus dokumen kustom, dan tombol **Closing / Selesai**).
- **Ringkasan Operasional** — KPI shipment aktif (Impor/Ekspor), pengawasan batas *free time* demurrage, estimasi pungutan belum lunas, dan distribusi jalur kepabeanan (Hijau, Kuning, Merah, MITA/AEO, Belum Tetap).
- **Tracking Shipment PIB / PEB** — CRUD dokumen `PIB 2.0`, `BC 2.3`, `BC 1.6`, `PEB 3.0`, `BC 2.5`, dan `BC 4.0` tersimpan di SQLite lengkap dengan No. Aju 26 digit CEISA, Nopen, B/L atau AWB, nomor kontainer, kode billing, panel detail *slide-over* dengan *stepper* status, salin update WhatsApp, filter pencarian, dan ekspor CSV ramah Excel (UTF-8 BOM).
- **Checklist Dokumen & Kepatuhan Lartas** — Checklist per shipment terhubung dengan template standar (`BC 2.0 Umum`, `SKA/FTA`, `Lartas PI/LS/BPOM/SNI`, `PEB Ekspor`) dan generator pesan WA *Request Kekurangan Dokumen*.
- **Pencarian Cepat (`Ctrl+K`)** — Cari instan No. Aju, B/L, nomor kontainer, HS Code, atau nama importir dari halaman mana pun.

### Kalkulasi & Referensi
- **Kalkulator Bea Masuk, PDRI & Landed Cost** — Pratinjau hitung *real-time* di browser & validasi server-side (`CustomsMath.php`). Mendukung invoice *multi-HS Code* dengan alokasi proporsional *freight* & asuransi berdasarkan Incoterms (`EXW`, `FOB`, `CFR`, `CIF`, `DAP`, `DDP`), pembulatan ke atas Rp 1.000 ala DJBC, skema `PPN 11%` / `PPN 12% × DPP 11/12` / `PPN 12%`, `PPh Pasal 22` (`API 2,5%`, `Non-API 7,5%`, `Barang Tertentu`, `SKB`), perbandingan **MFN vs SKA/FTA**, simpan riwayat ke SQLite, cetak PDF, dan format salin WA.
- **Referensi HS Code (BTKI)** — Katalog contoh HS Code dengan tarif BM MFN/FTA, BMT, indikator Lartas & instansi pengawas, CRUD HS Code internal, serta tombol **Hitung** untuk memuat tarif ke kalkulator.
- **Kalkulator CBM & Kontainer** — Hitung volume karton (m³), berat volumetrik Air Cargo (`÷ 6.000`), *chargeable weight* Sea LCL (`W/M`), dan estimasi utilisasi kontainer `20' GP`, `40' GP`, dan `40' HC`.

### Master Data & Administrasi
- **Direktori Relasi & Importir** — Simpan NPWP, NIB, jenis API (`API-U`/`API-P`), status MITA/AEO, kontak *supplier*, dan *forwarder* dengan salin NPWP satu klik.
- **Penawaran Biaya Jasa PPJK** — Pembuat *quotation* interaktif (memisahkan biaya jasa kena PPN vs *at-cost / reimburse*) yang tersimpan di SQLite lengkap dengan pratinjau cetak A4 PDF dan salin ringkasan WhatsApp.
- **Data & Pengaturan** — Ubah kurs pajak (NDPBM) acuan, profil kop perusahaan, unduh & pulihkan backup penuh JSON, ekspor CSV shipment, dan reset ke data contoh.

## Struktur Proyek

```text
pabean-hub/
├── .github/workflows/ci.yml            # CI PHP 8.2 & 8.3 (php -l + tests)
├── composer.json                       # Metadata PSR-4 & scripts (tanpa vendor wajib)
├── router.php                          # Router built-in PHP development server
├── database/                           # Lokasi file pabean_hub.sqlite (otomatis dibuat)
├── public/                             # Webroot publik
│   ├── index.php                       # Front controller & route dispatcher
│   ├── favicon.svg
│   └── assets/
│       ├── css/                        # Design system (tokens, global, components)
│       └── js/app.js                   # Interaksi UI, Ctrl+K, live calc & WA copy
├── src/
│   ├── bootstrap.php                   # Session, security headers, autoloader PSR-4
│   ├── helpers.php                     # Escaping e(), CSRF token, flash, URL helper
│   ├── Database.php                    # Koneksi PDO SQLite, migrasi & auto-seed
│   ├── Domain/                         # Engine murni (CustomsMath, CbmMath, Format, WhatsApp)
│   ├── Repositories/WorkspaceRepository.php
│   └── Controllers/ActionController.php
├── templates/
│   ├── layout.php
│   ├── partials/                       # Badge, modal form shipment, slide-over drawer
│   └── pages/                          # 9 tampilan modul aplikasi
└── tests/run.php                       # Unit & SQLite integration tests
```

## Cara Menjalankan

### 1. PHP Built-in Server (Tercepat)

Prasyarat: **PHP 8.1+** dengan ekstensi `pdo_sqlite` dan `json` aktif.

```bash
git clone https://github.com/nvans125/pabean-hub.git
cd pabean-hub
php -S 127.0.0.1:8000 router.php
```

Buka `http://127.0.0.1:8000` di browser. Database `database/pabean_hub.sqlite` beserta data contoh realistis akan dibuat otomatis saat pertama kali dibuka.

### 2. Laragon / XAMPP / Apache / Nginx / cPanel

- Arahkan **Document Root** virtual host ke folder `public/` (agar `src/`, `templates/`, dan `database/` tidak bisa diakses langsung dari web).
- Pastikan folder `database/` memiliki izin tulis (*write permission*).
- Aktifkan ekstensi `pdo_sqlite` di `php.ini`.

## Pengujian & Lint

```bash
# Cek sintaks semua file PHP
find public src templates tests router.php -name '*.php' -print0 | xargs -0 -n1 php -l

# Jalankan unit test & test CRUD SQLite
php tests/run.php
```

## Keamanan & Regulasi

- **Keamanan**: Seluruh query database menggunakan **PDO Prepared Statements**, seluruh output HTML di-escape (`e()`), dan semua aksi `POST` dilindungi **token CSRF** (`hash_equals`). Cookie sesi memakai `HttpOnly` & `SameSite=Lax`. Untuk penggunaan tim di internet publik, tambahkan autentikasi pengguna (login) dan HTTPS.
- **Catatan Regulasi**: Kurs NDPBM mingguan Kemenkeu, klasifikasi HS Code BTKI 2022, BMT/BMAD/BMTP, dan ketentuan Lartas wajib diverifikasi ulang melalui **INSW (`insw.go.id`)** atau **CEISA 4.0** sebelum submit PIB/PEB.

## Lisensi

Dirilis di bawah [MIT License](./LICENSE).

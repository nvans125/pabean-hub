# Pabean Hub

Workspace operasional **Full Importir Indonesia** (langsung oleh Importir, **tanpa PPJK**) untuk mengelola alur impor dari persiapan dokumen hingga **SPPB** / **Closing**, lengkap dengan **Reminder otomatis**, **Kurs Pajak (NDPBM) Kemenkeu live**, **Login Google**, dan **Night Mode**.

- **Aplikasi Publik (Live):** https://pabean-eksim.cloud.run (alternatif: https://pabean-hub-578637928596.asia-southeast1.run.app)
- **Branch Aktif (Cloud Run):** [`deploy-pabean-eksim`](https://github.com/nvans125/pabean-hub/tree/deploy-pabean-eksim)

## Struktur Branch

| Branch | Stack | Keterangan |
| --- | --- | --- |
| [`deploy-pabean-eksim`](https://github.com/nvans125/pabean-hub/tree/deploy-pabean-eksim) | React 19 + TypeScript + Firebase + Cloud Run | **Versi produksi aktif** di `https://pabean-eksim.cloud.run` |
| [`main`](https://github.com/nvans125/pabean-hub/tree/main) | PHP 8 + MySQL + Bootstrap 5.3 | Edisi hosting PHP/MySQL (cPanel / VPS / Docker) |
| [`react-firebase-backup`](https://github.com/nvans125/pabean-hub/tree/react-firebase-backup) | React + Firebase | Arsip snapshot sebelum pembaruan Full Importir |
| [`php-legacy`](https://github.com/nvans125/pabean-hub/tree/php-legacy) | PHP 8 + SQLite | Arsip versi awal PHP + SQLite |

## Perusahaan & Alur Dokumen Otomatis

1. **PT. Artha Adipersada (`AA`)**
   - **BC 2.3:** `BL`, `INVPL`, `ECOO`, `SURAT KEPUTUSAN` (otomatis terisi tanpa perlu input nomor SK), dan **`INVOICE INTERCHANGE`** (wajib ada sebelum Closing). Tanpa kode billing di BC 2.3; estimasi pungutan dapat berbeda dengan BC 2.5 karena perbedaan kurs.
   - **Lanjutan BC 2.5 (Pengeluaran Barang dari TPB):** dibuat langsung dari project BC 2.3 dengan dokumen `INVPL`, `SC`, `ECOO`, `LS`. Setelah sending PIB muncul **Kode Billing**; setelah lunas, penjaluran **SPPB / SPJK / SPJM** dibuka. **BC 2.5 selesai di tahap SPPB** (tidak memerlukan Closing).
2. **PT. Agro Mandiri Abadi (`AMA`)**
   - **Opsi 1 — BC 2.0 Lartas SKI:** `BL`, `INVPL`, `ECOO`, `SKI`.
   - **Opsi 2 — BC 2.0 Karantina:** `BL`, `INVPL`, `ECOO`, `COA`, `PHYTO`, `HEALTH`, `PRIOR`.
3. **CV. Sarana Inti Maju (`SIM`)**
   - **BC 2.0:** `BL`, `INVPL`, `ECOO`, serta `LARTAS DI` (opsional jika dibutuhkan).

## Fitur Utama

- **Login Page & Akses Aman** — Halaman login khusus untuk pengunjung yang belum masuk; data disimpan terisolasi per akun Google di Cloud Firestore.
- **Night Mode / Light Mode** — Tema gelap *Deep Harbor Slate* yang lembut dan nyaman di mata, tersimpan otomatis di `localStorage` tanpa kedipan putih saat reload. Toggle tersedia di halaman Login dan topbar.
- **Tracking Project & Checklist** — Alur tahap demi tahap sesuai jenis dokumen (`BC 2.3`, `BC 2.5`, `BC 2.0`), tambah/hapus dokumen kustom, catatan operasional, dan validasi sebelum Closing.
- **Pusat Reminder** — Pengingat otomatis untuk dokumen wajib belum lengkap, project belum Closing / kurang dokumen saat Closing, serta jadwal kedatangan kapal (**ETA**).
- **Kurs Pajak (NDPBM) Kemenkeu Live** — Tersinkron otomatis dari `https://fiskal.kemenkeu.go.id/informasi-publik/kurs-pajak` melalui endpoint backend `/api/kurs-pajak` (cache 1 jam + auto-sync berkala, **tanpa pengisian manual**). Dilengkapi kartu spotlight `USD`, tren naik/turun, filter tab, dan tabel pencarian.
- **Kalkulator Bea Masuk & PDRI** — Menggunakan Kurs Pajak live secara otomatis (read-only), alokasi proporsional Incoterms, perbandingan MFN vs SKA/FTA, cetak PDF, dan ringkasan WhatsApp.
- **Referensi HS Code & CBM Kontainer** — Katalog tarif BTKI kustom serta perhitungan volume karton, berat volumetrik Air Cargo, W/M LCL, dan kapasitas `20' GP` / `40' GP` / `40' HC`.
- **Pencarian Cepat (`Ctrl+K`) & Data** — Pencarian instan project/Aju/B/L/HS Code, serta ekspor/impor backup JSON dan CSV ramah Excel (UTF-8 BOM).

## Arsitektur

- **Frontend:** React 19, TypeScript, Vite, CSS Design Tokens (`light` & `dark` theme)
- **Runtime Server:** Node.js 22 (`server.js`) — static SPA server, `/healthz`, dan proxy live Kurs Pajak `/api/kurs-pajak`
- **Auth & Database:** Firebase Authentication (Google Sign-In) & Cloud Firestore Enterprise (`pabean-hub-db`) dengan aturan keamanan [`firestore.rules`](./firestore.rules)
- **Hosting:** Google Cloud Run (`asia-southeast1`, Starter Tier)
- **CI:** GitHub Actions (`.github/workflows/ci.yml`) — `typecheck`, `lint`, `test`, `build`, dan `node --check server.js`

## Menjalankan Secara Lokal

Prasyarat: **Node.js 22+**.

```bash
git clone -b deploy-pabean-eksim https://github.com/nvans125/pabean-hub.git
cd pabean-hub
npm install
npm run dev
```

Build dan verifikasi produksi:

```bash
npm run typecheck
npm run lint
npm test
npm run build
node server.js
```

## Keamanan & Regulasi

- **Keamanan Data:** [`firestore.rules`](./firestore.rules) membatasi baca/tulis hanya untuk pemilik data (`ownerId == request.auth.uid`) dengan validasi skema teroptimasi di bawah batas 1.000 ekspresi Firestore.
- **Catatan Regulasi:** Pastikan tarif HS Code BTKI, BMT/BMAD/BMTP, Lartas, dan Kurs Pajak tetap diverifikasi ulang melalui **INSW** atau **CEISA 4.0** sebelum submit PIB resmi.

## Lisensi

Dirilis di bawah [MIT License](./LICENSE).

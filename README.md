# Pabean Hub (PHP + MySQL + Bootstrap 5)

Aplikasi web operasional **Full Importir** berbasis **PHP 8.1+**, **MySQL / MariaDB (PDO)**, dan **Bootstrap 5.3.3 + Bootstrap Icons 1.11.3** (disimpan lokal/offline di `public/assets/vendor/`). Dirancang untuk pemakaian pribadi **tanpa login** agar pengelolaan impor dari awal hingga **Closing** lebih cepat dan terpusat.

## Perusahaan & Aturan Dokumen Otomatis

Setiap kali menambah project baru, checklist dokumen dibuat otomatis sesuai perusahaan dan opsi dokumen:

| Kode | Perusahaan | Jenis / Opsi | Dokumen Otomatis |
| --- | --- | --- | --- |
| **AA** | **PT. Artha Adipersada** | `BC 2.3` (lanjutan `BC 2.5`) | `BL`, `INVPL`, `ECOO`, **`SURAT KEPUTUSAN` (otomatis terisi)** + bagian lanjutan **`BC 2.5`** yang mengaktifkan **`LS` (Laporan Surveyor)** |
| **AMA** | **PT. Agro Mandiri Abadi** | Opsi 1 — `BC 2.0` Lartas SKI | `BL`, `INVPL`, `ECOO`, `SKI` |
| **AMA** | **PT. Agro Mandiri Abadi** | Opsi 2 — `BC 2.0` Karantina | `BL`, `INVPL`, `ECOO`, `COA`, `PHYTO`, `HEALTH`, `PRIOR` |
| **SIM** | **CV. Sarana Inti Maju** | `BC 2.0` | `BL`, `INVPL`, `ECOO`, **`LARTAS DI` (opsional / bisa diaktifkan jika dibutuhkan)** |

## Fitur Utama

1. **Tracking 1 Project Berurutan (Awal &rarr; Closing)**
   - Alur 6 tahap per project:
     - **AA (`BC 2.3`)**: `1. Dok. BC 2.3` &rarr; `2. Submit BC 2.3` &rarr; `3. Masuk KB/TPB` &rarr; `4. BC 2.5 & LS` &rarr; `5. SPPB / Keluar` &rarr; `6. Closing`
     - **AMA & SIM (`BC 2.0`)**: `1. Persiapan Dok.` &rarr; `2. Submit BC 2.0` &rarr; `3. Validasi / Jalur` &rarr; `4. Billing & Bayar` &rarr; `5. SPPB & Bongkar` &rarr; `6. Closing`
   - Centang dokumen AJAX real-time, simpan nomor referensi dokumen, tambah dokumen tambahan, dan konfirmasi otomatis jika akan *Closing* padahal masih ada dokumen wajib yang kurang.
   - Tombol salin ringkasan & daftar kekurangan dokumen untuk WhatsApp.
2. **Pusat Reminder (3 Jenis)**
   - **Dokumen belum lengkap** pada project aktif.
   - **Project belum closing / kurang dokumen saat closing** (termasuk lewat target closing atau `BC 2.5 / LS` belum selesai).
   - **ETA / Kapal datang** (bisa diatur rentang harinya di *Data & Pengaturan*).
3. **Kurs Pajak (NDPBM) Kemenkeu Otomatis**
   - Sinkronisasi otomatis langsung dari `https://fiskal.kemenkeu.go.id/informasi-publik/kurs-pajak` (memuat Nomor KMK, periode berlaku, dan normalisasi **JPY per 1 Yen** dari satuan 100 Yen).
   - Tersedia tombol **Update Sekarang** dan input manual jika server sedang offline.
4. **Alat Bantu Impor**
   - **Kalkulator Bea Masuk & PDRI** (terhubung otomatis ke Kurs Pajak live, mendukung BM MFN/FTA, BMT, PPN, PPh 22, biaya lokal, dan simpan riwayat simulasi).
   - **Database HS Code** (tambah & hapus custom HS Code).
   - **Kalkulator CBM & Muat Kontainer** (`20' GP`, `40' GP`, `40' HC`, Sea LCL, Air chargeable weight).
   - **Ekspor CSV & Backup JSON** serta pengaturan reminder/kurs.

## Cara Menjalankan

### 1. Menggunakan Docker Compose (Tercepat)

```bash
docker compose up -d --build
```

Akses di `http://localhost:8000` (database MySQL 8.4 otomatis bermigrasi dan terisi data awal 3 perusahaan + contoh project).

### 2. Menggunakan Laragon / XAMPP / PHP + MySQL Lokal

1. Pastikan PHP **8.1+** dengan ekstensi `pdo_mysql`, `curl`, `dom`, `mbstring`, `json` serta **MySQL / MariaDB** sudah aktif.
2. Buat database kosong bernama `pabean_hub`.
   - Tabel dan data awal akan dibuat otomatis saat aplikasi pertama kali dibuka, atau bisa impor manual dari [`database/schema.sql`](database/schema.sql).
3. Sesuaikan kredensial database bila perlu dengan menyalin `config/config.local.php.example` menjadi `config/config.local.php` (file ini tidak di-commit ke Git) atau set environment variable `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`.
4. Jalankan server lokal:

```bash
php -S 127.0.0.1:8000 router.php
```

Lalu buka `http://127.0.0.1:8000` di browser Anda.

### 3. Deploy ke Hosting PHP + MySQL (cPanel / VPS)

- Arahkan document root domain/subdomain ke folder `public/` (disarankan). Jika shared hosting tidak bisa mengubah document root dan file di-upload ke `public_html/`, file [`.htaccess`](.htaccess) di root otomatis meneruskan request ke `public/` dan memblokir akses langsung ke folder `config/`, `src/`, `database/`, `templates/`, dan `tests/`.
- Buat database MySQL + user database di cPanel/VPS, lalu salin `config/config.local.php.example` menjadi `config/config.local.php` dan isi kredensial database hosting Anda (skema tabel & data awal akan ter-migrasi otomatis saat pertama kali dibuka, atau impor manual [`database/schema.sql`](database/schema.sql) lewat phpMyAdmin).
- Pastikan PHP **8.1+** dengan ekstensi `pdo_mysql`, `curl`, `dom`, `mbstring`, `json` aktif agar auto-update Kurs Pajak Kemenkeu berjalan lancar.
- **Keamanan untuk akses publik:** Karena aplikasi sengaja dibuat *tanpa login*, aktifkan **Directory Privacy (Password Protect Directory / HTTP Basic Auth)** di cPanel atau Nginx `auth_basic` / pembatasan IP jika dipasang di domain publik agar data impor pribadi Anda tidak bisa dibuka atau diubah orang lain.

> **Catatan Hosting Google Cloud Starter Tier:** Layanan Google Cloud Starter Tier sebelumnya hanya mendukung static/Node.js + Firestore dan tidak menyediakan MySQL untuk aplikasi PHP + MySQL secara langsung tanpa upgrade ke project GCP berbayar. Karena itu, versi PHP + MySQL ini siap dijalankan di Laragon, XAMPP, Docker, VPS, atau shared hosting cPanel PHP/MySQL.

## Pengujian Otomatis

```bash
# Unit test saja
php tests/run.php

# Unit test + integrasi MySQL nyata
RUN_DB_TESTS=1 DB_USER=root DB_PASS=root php tests/run.php

# Tambahan uji sinkronisasi live Kemenkeu
RUN_DB_TESTS=1 RUN_LIVE_KURS_TEST=1 DB_USER=root DB_PASS=root php tests/run.php
```

## Branch Cadangan di GitHub

- **`main`** — Versi terbaru **PHP 8 + MySQL + Bootstrap 5.3** (Full Importir, tanpa login).
- **`react-firebase-backup`** — Cadangan versi React + TypeScript + Firebase/Firestore (masih berjalan di Cloud Run `https://pabean-eksim.cloud.run`).
- **`php-legacy`** — Arsip versi awal PHP + SQLite.

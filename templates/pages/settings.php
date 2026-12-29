<?php

declare(strict_types=1);

$dbSizeKb = is_file(DB_PATH) ? number_format(filesize(DB_PATH) / 1024, 1) : '0.0';
?>
<div class="stack-lg">
  <div class="page-header" style="margin-bottom:0">
    <div>
      <h1 class="page-title">Data, Kurs NDPBM &amp; Pengaturan</h1>
      <p class="page-subtitle">Kelola profil perusahaan PPJK, perbarui kurs pajak mingguan, serta ekspor/impor backup database SQLite.</p>
    </div>
  </div>

  <div class="grid-2">
    <form method="post" action="/" class="surface surface-pad stack-md">
      <?= csrf_field() ?>
      <input type="hidden" name="action" value="save_ndpbm">
      <div>
        <h2 class="surface-title">Kurs Pajak (NDPBM) Default</h2>
        <p class="text-xs text-muted" style="margin-top:2px">Digunakan sebagai nilai awal Kalkulator Bea Masuk dan sidebar.</p>
      </div>
      <div class="form-grid-2">
        <?php foreach (['USD', 'EUR', 'CNY', 'JPY', 'SGD', 'KRW'] as $cur): ?>
          <div class="field">
            <label class="field-label" for="rate-<?= e($cur) ?>">1 <?= e($cur) ?> → IDR</label>
            <input id="rate-<?= e($cur) ?>" name="rate_<?= e($cur) ?>" type="number" step="0.1" min="0" class="input mono" value="<?= e($ndpbmRates[$cur] ?? 1) ?>">
          </div>
        <?php endforeach; ?>
      </div>
      <button type="submit" class="btn btn-primary" style="align-self:flex-start">Simpan Kurs NDPBM</button>
    </form>

    <section class="surface surface-pad stack-md">
      <div>
        <h2 class="surface-title">Database SQLite &amp; Backup</h2>
        <p class="text-xs text-muted" style="margin-top:2px">File database lokal: <span class="mono">database/pabean_hub.sqlite</span> (<strong><?= e($dbSizeKb) ?> KB</strong>).</p>
      </div>

      <div class="notice notice-teal">
        <span class="text-xs">Unduh backup JSON secara berkala agar seluruh data shipment, checklist, relasi, dan HS Code kustom tetap aman saat migrasi server.</span>
      </div>

      <div class="row-gap">
        <a href="/?export=backup_json" class="btn btn-secondary" style="text-decoration:none">↓ Unduh Backup JSON</a>
        <a href="/?export=shipments_csv" class="btn btn-secondary" style="text-decoration:none">↓ Ekspor Shipments CSV</a>
      </div>

      <div class="divider-line" style="margin:4px 0"></div>

      <form method="post" action="/" enctype="multipart/form-data" class="row-gap">
        <?= csrf_field() ?>
        <input type="hidden" name="action" value="import_backup">
        <input type="file" name="backup_file" accept="application/json,.json" class="input input-sm" style="max-width:240px;padding-top:4px" required>
        <button type="submit" class="btn btn-secondary btn-sm">Pulihkan JSON</button>
      </form>

      <form method="post" action="/" onsubmit="return confirm('Reset seluruh database SQLite ke data contoh bawaan?')">
        <?= csrf_field() ?>
        <input type="hidden" name="action" value="reset_seed">
        <button type="submit" class="btn btn-danger btn-sm">Reset Data Contoh</button>
      </form>
    </section>
  </div>

  <form method="post" action="/" class="surface surface-pad stack-md">
    <?= csrf_field() ?>
    <input type="hidden" name="action" value="save_company">
    <div>
      <h2 class="surface-title">Profil Perusahaan (Kop Surat Penawaran PPJK)</h2>
      <p class="text-xs text-muted" style="margin-top:2px">Ditampilkan pada dokumen cetak / PDF penawaran jasa kepabeanan.</p>
    </div>
    <div class="form-grid-3">
      <div class="field"><label class="field-label">Nama Perusahaan</label><input name="name" class="input" value="<?= e($company['name'] ?? '') ?>"></div>
      <div class="field"><label class="field-label">No. Izin PPJK</label><input name="ppjk_license" class="input mono" value="<?= e($company['ppjk_license'] ?? '') ?>"></div>
      <div class="field"><label class="field-label">NPWP</label><input name="npwp" class="input mono" value="<?= e($company['npwp'] ?? '') ?>"></div>
    </div>
    <div class="form-grid-2">
      <div class="field"><label class="field-label">Tagline / Layanan</label><input name="tagline" class="input" value="<?= e($company['tagline'] ?? '') ?>"></div>
      <div class="field"><label class="field-label">PIC Default (Shipment Baru)</label><input name="default_pic" class="input" value="<?= e($company['default_pic'] ?? '') ?>"></div>
    </div>
    <div class="form-grid-3">
      <div class="field"><label class="field-label">Telepon / WA</label><input name="phone" class="input" value="<?= e($company['phone'] ?? '') ?>"></div>
      <div class="field"><label class="field-label">Email</label><input name="email" class="input" value="<?= e($company['email'] ?? '') ?>"></div>
      <div class="field"><label class="field-label">Rekening Pembayaran</label><input name="bank_info" class="input" value="<?= e($company['bank_info'] ?? '') ?>"></div>
    </div>
    <div class="field"><label class="field-label">Alamat Kantor</label><input name="address" class="input" value="<?= e($company['address'] ?? '') ?>"></div>
    <button type="submit" class="btn btn-primary" style="align-self:flex-start">Simpan Profil</button>
  </form>
</div>

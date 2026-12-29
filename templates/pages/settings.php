<?php

declare(strict_types=1);
?>
<div class="mb-3">
  <h1 class="h4 fw-bold mb-1">Data &amp; Pengaturan</h1>
  <p class="text-muted small mb-0">Atur rentang reminder ETA, auto-update Kurs Pajak Kemenkeu, serta ekspor/backup database MySQL.</p>
</div>

<div class="row g-3">
  <div class="col-md-6">
    <div class="card-clean p-3 h-100">
      <h2 class="h6 fw-bold mb-3">Pengaturan Reminder &amp; Kurs Pajak</h2>
      <form method="post" action="/">
        <?= csrf_field() ?>
        <input type="hidden" name="action" value="save_settings">
        <div class="mb-3">
          <label class="form-label small fw-semibold" for="setEtaDays">Jendela Reminder ETA / Kapal Datang (hari sebelum tiba)</label>
          <input type="number" id="setEtaDays" name="eta_reminder_days" min="1" max="60" class="form-control mono" value="<?= e($settings['eta_reminder_days'] ?? '7') ?>">
        </div>
        <div class="form-check form-switch mb-3">
          <input class="form-check-input" type="checkbox" id="setAutoSync" name="auto_sync_kurs" value="1" <?= ($settings['auto_sync_kurs'] ?? '1') === '1' ? 'checked' : '' ?>>
          <label class="form-check-label small" for="setAutoSync">Otomatis update Kurs Pajak dari Kemenkeu setiap 6 jam</label>
        </div>
        <button type="submit" class="btn btn-teal btn-sm"><i class="bi bi-save me-1"></i>Simpan Pengaturan</button>
      </form>
    </div>
  </div>

  <div class="col-md-6">
    <div class="card-clean p-3 h-100">
      <h2 class="h6 fw-bold mb-3">Backup &amp; Ekspor Data</h2>
      <p class="small text-muted">Seluruh data project, dokumen kelengkapan, kurs pajak, dan HS Code tersimpan di database MySQL (<code><?= e($config['db']['name']) ?></code>).</p>
      <div class="d-flex flex-wrap gap-2 mb-3">
        <a href="/?export=csv" class="btn btn-sm btn-outline-dark"><i class="bi bi-file-earmark-spreadsheet me-1"></i>Ekspor Projects CSV</a>
        <a href="/?export=json" class="btn btn-sm btn-outline-dark"><i class="bi bi-download me-1"></i>Unduh Backup JSON</a>
      </div>
      <hr>
      <form method="post" action="/" onsubmit="return confirm('Reset seluruh project ke 4 data contoh (AA, AMA SKI, AMA Karantina, SIM)?');">
        <?= csrf_field() ?>
        <input type="hidden" name="action" value="reset_demo">
        <button type="submit" class="btn btn-sm btn-outline-danger"><i class="bi bi-arrow-counterclockwise me-1"></i>Reset Data Contoh 3 PT</button>
      </form>
    </div>
  </div>
</div>

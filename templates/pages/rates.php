<?php

declare(strict_types=1);
?>
<div class="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-3">
  <div>
    <h1 class="h4 fw-bold mb-1">Kurs Pajak (NDPBM) Kemenkeu</h1>
    <p class="text-muted small mb-0">
      Diperbarui otomatis mengikuti situs resmi <code>fiskal.kemenkeu.go.id/informasi-publik/kurs-pajak</code>.
    </p>
  </div>
  <form method="post" action="/">
    <?= csrf_field() ?>
    <input type="hidden" name="action" value="sync_kurs">
    <input type="hidden" name="return_to" value="<?= e(app_url('rates')) ?>">
    <button type="submit" class="btn btn-sm btn-teal">
      <i class="bi bi-arrow-clockwise me-1"></i>Update Kurs Sekarang
    </button>
  </form>
</div>

<div class="row g-3 mb-3">
  <div class="col-md-4">
    <div class="card-clean p-3 h-100">
      <div class="small text-muted">Dasar KMK</div>
      <div class="fw-bold"><?= e($settings['kurs_kmk'] ?: '—') ?></div>
    </div>
  </div>
  <div class="col-md-4">
    <div class="card-clean p-3 h-100">
      <div class="small text-muted">Tanggal Berlaku</div>
      <div class="fw-bold"><?= e($settings['kurs_period'] ?: '—') ?></div>
    </div>
  </div>
  <div class="col-md-4">
    <div class="card-clean p-3 h-100">
      <div class="small text-muted">Status Sinkronisasi</div>
      <div class="fw-semibold"><?= e($settings['kurs_status'] ?? '—') ?></div>
      <div class="small text-muted mono"><?= e($settings['kurs_last_sync'] ?: 'Belum pernah') ?></div>
    </div>
  </div>
</div>

<div class="card-clean overflow-hidden">
  <div class="table-responsive">
    <table class="table table-hover align-middle mb-0 small">
      <thead class="table-light">
        <tr>
          <th>Kode</th>
          <th>Mata Uang</th>
          <th class="text-end">Nilai Resmi KMK</th>
          <th class="text-end">Per 1 Unit (IDR)</th>
          <th class="text-end">Perubahan</th>
          <th>Sumber</th>
          <th class="text-end" style="width: 220px;">Override Manual</th>
        </tr>
      </thead>
      <tbody>
        <?php foreach ($exchangeRates as $r):
          $chg = (float) $r['change_idr'] * (int) $r['unit'];
        ?>
          <tr>
            <td class="fw-bold mono"><?= e($r['currency_code']) ?></td>
            <td>
              <?= e($r['currency_name']) ?>
              <?php if ((int) $r['unit'] === 100): ?>
                <span class="badge text-bg-light border">per 100 JPY</span>
              <?php endif; ?>
            </td>
            <td class="text-end mono">Rp <?= number_format((float) $r['rate_raw'], 2, ',', '.') ?></td>
            <td class="text-end mono fw-semibold">Rp <?= number_format((float) $r['rate_idr'], (float) $r['rate_idr'] < 200 ? 4 : 2, ',', '.') ?></td>
            <td class="text-end mono <?= $chg > 0 ? 'text-danger' : ($chg < 0 ? 'text-success' : 'text-muted') ?>">
              <?= $chg == 0 ? '—' : (($chg > 0 ? '+' : '') . number_format($chg, 2, ',', '.')) ?>
            </td>
            <td class="text-muted"><?= e($r['source']) ?></td>
            <td>
              <?php if ($r['currency_code'] !== 'IDR'): ?>
                <form method="post" action="/" class="d-flex gap-1 justify-content-end">
                  <?= csrf_field() ?>
                  <input type="hidden" name="action" value="update_manual_rate">
                  <input type="hidden" name="currency_code" value="<?= e($r['currency_code']) ?>">
                  <input type="number" step="0.01" min="0.01" name="rate_idr" value="<?= e($r['rate_idr']) ?>" class="form-control form-control-sm mono" style="width: 138px;">
                  <button type="submit" class="btn btn-sm btn-outline-secondary" title="Simpan"><i class="bi bi-save"></i></button>
                </form>
              <?php endif; ?>
            </td>
          </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
  </div>
</div>

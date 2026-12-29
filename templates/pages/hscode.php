<?php

declare(strict_types=1);
?>
<div class="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-3">
  <div>
    <h1 class="h4 fw-bold mb-1">Referensi HS Code (BTKI)</h1>
    <p class="text-muted small mb-0">Katalog tarif dan catatan Lartas internal untuk ketiga perusahaan impor.</p>
  </div>
  <button type="button" class="btn btn-sm btn-teal" data-bs-toggle="modal" data-bs-target="#modalAddHs">
    <i class="bi bi-plus-lg me-1"></i>Tambah HS Code
  </button>
</div>

<div class="alert alert-info py-2 px-3 small mb-3">
  <i class="bi bi-info-circle me-1"></i>Selalu verifikasi ulang tarif BTKI terbaru &amp; ketentuan Lartas resmi di <strong>INSW (insw.go.id)</strong> sebelum submit dokumen BC.
</div>

<div class="card-clean overflow-hidden">
  <div class="table-responsive">
    <table class="table table-hover align-middle mb-0 small">
      <thead class="table-light">
        <tr>
          <th>HS Code</th>
          <th>Uraian &amp; Dokumen</th>
          <th class="text-end">BM MFN</th>
          <th class="text-end">BM FTA</th>
          <th>Lartas</th>
          <th class="text-end">Aksi</th>
        </tr>
      </thead>
      <tbody>
        <?php foreach ($hsCodes as $h): ?>
          <tr>
            <td class="mono fw-bold text-nowrap"><?= e($h['code']) ?></td>
            <td>
              <div class="fw-semibold"><?= e($h['description']) ?></div>
              <div class="text-muted" style="font-size: 0.74rem;">Dok: <?= e($h['required_docs']) ?></div>
            </td>
            <td class="text-end mono"><?= number_format((float) $h['bm_mfn'], 1, ',', '.') ?>%</td>
            <td class="text-end mono text-success fw-semibold"><?= number_format((float) $h['bm_fta'], 1, ',', '.') ?>%</td>
            <td>
              <?php if ((int) $h['is_lartas'] === 1): ?>
                <span class="badge text-bg-warning">Lartas</span>
                <div class="text-muted" style="font-size: 0.7rem;"><?= e($h['lartas_agencies']) ?></div>
              <?php else: ?>
                <span class="badge text-bg-success">Bebas Lartas</span>
              <?php endif; ?>
            </td>
            <td class="text-end text-nowrap">
              <a href="<?= e(app_url('calculator', [
                'hs' => $h['code'],
                'mfn' => $h['bm_mfn'],
                'fta' => $h['bm_fta'],
                'bmt' => $h['bmt'],
                'desc' => $h['description'],
              ])) ?>" class="btn btn-sm btn-outline-dark py-0 px-2">Hitung</a>
              <?php if ((int) $h['is_custom'] === 1): ?>
                <form method="post" action="/" class="d-inline">
                  <?= csrf_field() ?>
                  <input type="hidden" name="action" value="delete_hs">
                  <input type="hidden" name="id" value="<?= (int) $h['id'] ?>">
                  <button type="submit" class="btn btn-sm btn-outline-danger py-0 px-2"><i class="bi bi-trash"></i></button>
                </form>
              <?php endif; ?>
            </td>
          </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
  </div>
</div>

<div class="modal fade" id="modalAddHs" tabindex="-1" aria-hidden="true">
  <div class="modal-dialog">
    <form method="post" action="/" class="modal-content">
      <?= csrf_field() ?>
      <input type="hidden" name="action" value="create_hs">
      <div class="modal-header">
        <h5 class="modal-title fw-bold">Tambah HS Code Internal</h5>
        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
      </div>
      <div class="modal-body row g-2">
        <div class="col-6">
          <label class="form-label small fw-semibold">HS Code *</label>
          <input type="text" name="code" class="form-control form-control-sm mono" required placeholder="8504.40.90">
        </div>
        <div class="col-6">
          <label class="form-label small fw-semibold">Kategori</label>
          <input type="text" name="category" class="form-control form-control-sm" value="Umum">
        </div>
        <div class="col-12">
          <label class="form-label small fw-semibold">Uraian Barang *</label>
          <input type="text" name="description" class="form-control form-control-sm" required>
        </div>
        <div class="col-4">
          <label class="form-label small fw-semibold">BM MFN (%)</label>
          <input type="number" step="0.1" name="bm_mfn" class="form-control form-control-sm mono" value="5">
        </div>
        <div class="col-4">
          <label class="form-label small fw-semibold">BM FTA (%)</label>
          <input type="number" step="0.1" name="bm_fta" class="form-control form-control-sm mono" value="0">
        </div>
        <div class="col-4">
          <label class="form-label small fw-semibold">BMT (%)</label>
          <input type="number" step="0.1" name="bmt" class="form-control form-control-sm mono" value="0">
        </div>
        <div class="col-12">
          <label class="form-label small fw-semibold">Dokumen Wajib</label>
          <input type="text" name="required_docs" class="form-control form-control-sm" value="BL, INVPL, ECOO">
        </div>
        <div class="col-12">
          <div class="form-check">
            <input class="form-check-input" type="checkbox" name="is_lartas" value="1" id="hsLartas">
            <label class="form-check-label small" for="hsLartas">Termasuk Lartas / Karantina</label>
          </div>
        </div>
        <div class="col-12">
          <label class="form-label small fw-semibold">Instansi Lartas</label>
          <input type="text" name="lartas_agencies" class="form-control form-control-sm" placeholder="mis. BPOM (SKI), Karantina">
        </div>
      </div>
      <div class="modal-footer bg-light">
        <button type="button" class="btn btn-sm btn-outline-secondary" data-bs-dismiss="modal">Batal</button>
        <button type="submit" class="btn btn-sm btn-teal">Simpan HS Code</button>
      </div>
    </form>
  </div>
</div>

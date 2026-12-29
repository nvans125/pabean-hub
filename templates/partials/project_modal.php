<?php

declare(strict_types=1);

$defaultCo = in_array(strtoupper((string) ($_GET['company'] ?? '')), ['AA', 'AMA', 'SIM'], true)
    ? strtoupper((string) $_GET['company'])
    : 'AA';
?>
<div class="modal fade" id="modalNewProject" tabindex="-1" aria-labelledby="modalNewProjectLabel" aria-hidden="true">
  <div class="modal-dialog modal-lg modal-dialog-scrollable">
    <form method="post" action="/" class="modal-content">
      <?= csrf_field() ?>
      <input type="hidden" name="action" value="create_project">
      <div class="modal-header">
        <div>
          <h5 class="modal-title fw-bold" id="modalNewProjectLabel">Tambah Project Impor Baru</h5>
          <div class="small text-muted">Dokumen kelengkapan otomatis dibuat sesuai Perusahaan &amp; Opsi Project.</div>
        </div>
        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Tutup"></button>
      </div>
      <div class="modal-body">
        <div class="row g-3">
          <div class="col-md-6">
            <label class="form-label small fw-semibold" for="npCompany">Perusahaan (Importir) *</label>
            <select id="npCompany" name="company_code" class="form-select" required>
              <?php foreach ($companies as $c): ?>
                <option value="<?= e($c['code']) ?>" <?= $defaultCo === $c['code'] ? 'selected' : '' ?>>
                  <?= e($c['name']) ?> (<?= e($c['code']) ?>)
                </option>
              <?php endforeach; ?>
            </select>
          </div>
          <div class="col-md-6">
            <label class="form-label small fw-semibold" for="npOption">Jenis / Opsi Project *</label>
            <select id="npOption" name="option_code" class="form-select" required></select>
          </div>

          <div class="col-12">
            <div class="p-2 px-3 rounded border bg-light">
              <div class="small text-muted mb-2" id="npOptionHint"></div>
              <div class="d-flex flex-wrap gap-1" id="npDocPreview"></div>
            </div>
          </div>

          <div id="npAaWrap" class="col-12">
            <div class="p-2 px-3 rounded border border-info-subtle bg-info-subtle bg-opacity-25 row g-2 align-items-center">
              <div class="col-md-7">
                <div class="form-check mb-0">
                  <input class="form-check-input" type="checkbox" id="npHasBc25" name="has_bc25" value="1">
                  <label class="form-check-label small fw-semibold" for="npHasBc25">
                    Aktifkan lanjutan BC 2.5 sekarang (butuh LS)
                  </label>
                </div>
              </div>
              <div class="col-md-5">
                <input type="text" name="sk_ref" class="form-control form-control-sm mono" placeholder="No. Surat Keputusan (opsional)">
              </div>
            </div>
          </div>

          <div id="npSimWrap" class="col-12 d-none">
            <div class="p-2 px-3 rounded border border-warning-subtle bg-warning-subtle bg-opacity-25">
              <div class="form-check mb-0">
                <input class="form-check-input" type="checkbox" id="npNeedsLartasDi" name="needs_lartas_di" value="1">
                <label class="form-check-label small fw-semibold" for="npNeedsLartasDi">
                  Project ini membutuhkan dokumen LARTAS DI (centang jika dibutuhkan)
                </label>
              </div>
            </div>
          </div>

          <div class="col-md-8">
            <label class="form-label small fw-semibold" for="npName">Nama Project *</label>
            <input type="text" id="npName" name="project_name" class="form-control" required placeholder="mis. Impor Bahan Baku Baja Batch 02">
          </div>
          <div class="col-md-4">
            <label class="form-label small fw-semibold" for="npCode">Kode Project</label>
            <input type="text" id="npCode" name="project_code" class="form-control mono" placeholder="Otomatis">
          </div>

          <div class="col-md-4">
            <label class="form-label small fw-semibold" for="npEta">ETA / Kapal Datang</label>
            <input type="date" id="npEta" name="eta_date" class="form-control" value="<?= date('Y-m-d', strtotime('+5 days')) ?>">
          </div>
          <div class="col-md-4">
            <label class="form-label small fw-semibold" for="npClosing">Target Closing</label>
            <input type="date" id="npClosing" name="target_closing_date" class="form-control" value="<?= date('Y-m-d', strtotime('+10 days')) ?>">
          </div>
          <div class="col-md-4">
            <label class="form-label small fw-semibold" for="npVessel">Nama Kapal / Vessel</label>
            <input type="text" id="npVessel" name="vessel_name" class="form-control" placeholder="mis. COSCO HARMONY">
          </div>

          <div class="col-md-4">
            <label class="form-label small fw-semibold" for="npBl">No. B/L</label>
            <input type="text" id="npBl" name="bl_number" class="form-control mono" placeholder="COSU6391...">
          </div>
          <div class="col-md-4">
            <label class="form-label small fw-semibold" for="npContainer">No. Kontainer</label>
            <input type="text" id="npContainer" name="container_no" class="form-control mono" placeholder="CSNU7482...">
          </div>
          <div class="col-md-4">
            <label class="form-label small fw-semibold" for="npSize">Ukuran</label>
            <select id="npSize" name="container_size" class="form-select">
              <option value="40HC">40HC</option>
              <option value="40GP">40GP</option>
              <option value="20GP">20GP</option>
              <option value="LCL">LCL</option>
              <option value="AIR">AIR</option>
            </select>
          </div>

          <div class="col-md-6">
            <label class="form-label small fw-semibold" for="npSupplier">Supplier / Pengirim</label>
            <input type="text" id="npSupplier" name="supplier_name" class="form-control" placeholder="Nama supplier luar negeri">
          </div>
          <div class="col-md-6">
            <label class="form-label small fw-semibold" for="npCommodity">Komoditas / Barang</label>
            <input type="text" id="npCommodity" name="commodity" class="form-control" placeholder="Ringkasan jenis barang">
          </div>

          <div class="col-md-4">
            <label class="form-label small fw-semibold" for="npCurrency">Valuta</label>
            <select id="npCurrency" name="currency" class="form-select">
              <?php foreach (['USD', 'EUR', 'CNY', 'SGD', 'JPY', 'KRW', 'MYR', 'AUD', 'IDR'] as $cur): ?>
                <option value="<?= e($cur) ?>"><?= e($cur) ?></option>
              <?php endforeach; ?>
            </select>
          </div>
          <div class="col-md-4">
            <label class="form-label small fw-semibold" for="npCif">Nilai CIF / Invoice</label>
            <input type="number" step="0.01" min="0" id="npCif" name="cif_value" class="form-control mono" value="0">
          </div>
          <div class="col-md-4">
            <label class="form-label small fw-semibold" for="npPod">Pelabuhan Bongkar</label>
            <input type="text" id="npPod" name="pod" class="form-control" value="Tanjung Priok, ID">
          </div>

          <div class="col-12">
            <label class="form-label small fw-semibold" for="npNotes">Catatan</label>
            <textarea id="npNotes" name="notes" rows="2" class="form-control" placeholder="Catatan pengurusan dokumen, jadwal bongkar, dll."></textarea>
          </div>
        </div>
      </div>
      <div class="modal-footer bg-light">
        <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Batal</button>
        <button type="submit" class="btn btn-teal">
          <i class="bi bi-check-lg me-1"></i>Simpan Project
        </button>
      </div>
    </form>
  </div>
</div>

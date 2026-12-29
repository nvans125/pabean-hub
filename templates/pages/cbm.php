<?php

declare(strict_types=1);
?>
<div id="cbmCalculator">
  <div class="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-3">
    <div>
      <h1 class="h4 fw-bold mb-1">Kalkulator CBM &amp; Kapasitas Kontainer</h1>
      <p class="text-muted small mb-0">Hitung kubikasi (m³), berat volumetrik Air Cargo (÷6.000), LCL (W/M), dan utilisasi 20GP / 40GP / 40HC.</p>
    </div>
    <button type="button" id="btnAddCbmRow" class="btn btn-sm btn-teal"><i class="bi bi-plus-lg me-1"></i>Tambah Dimensi</button>
  </div>

  <div class="row g-3 mb-3">
    <div class="col-6 col-xl-3"><div class="card-clean p-3"><div class="small text-muted">Total CBM</div><div id="cbmTotal" class="fs-4 fw-bold mono">0.00 m³</div><div id="cbmQty" class="small text-muted">0 karton</div></div></div>
    <div class="col-6 col-xl-3"><div class="card-clean p-3"><div class="small text-muted">Total Berat Aktual</div><div id="cbmKg" class="fs-4 fw-bold mono">0 kg</div><div class="small text-muted">Gross weight</div></div></div>
    <div class="col-6 col-xl-3"><div class="card-clean p-3"><div class="small text-muted">Chargeable Air</div><div id="cbmAir" class="fs-4 fw-bold mono">0 kg</div><div class="small text-muted">÷ 6.000</div></div></div>
    <div class="col-6 col-xl-3"><div class="card-clean p-3"><div class="small text-muted">Chargeable Sea LCL</div><div id="cbmLcl" class="fs-4 fw-bold mono">0.00 R/T</div><div class="small text-muted">Basis W/M</div></div></div>
  </div>

  <div class="alert alert-info py-2 px-3 small fw-semibold mb-3" id="cbmRec">Rekomendasi: —</div>

  <div class="row g-3">
    <div class="col-lg-8">
      <div class="card-clean p-3">
        <div id="cbmRows" class="d-flex flex-column gap-2">
          <div class="cbm-row border rounded p-2 bg-light">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <input type="text" class="form-control form-control-sm me-2" value="Karton / Palet Batch 1">
              <span class="badge text-bg-info text-dark mono cbm-row-val me-2">0.00 m³</span>
              <button type="button" class="btn btn-sm btn-outline-danger btn-remove-cbm"><i class="bi bi-trash"></i></button>
            </div>
            <div class="row g-2">
              <div class="col"><label class="small text-muted">P (cm)</label><input type="number" class="form-control form-control-sm mono cbm-p" value="60"></div>
              <div class="col"><label class="small text-muted">L (cm)</label><input type="number" class="form-control form-control-sm mono cbm-l" value="45"></div>
              <div class="col"><label class="small text-muted">T (cm)</label><input type="number" class="form-control form-control-sm mono cbm-t" value="40"></div>
              <div class="col"><label class="small text-muted">Qty</label><input type="number" class="form-control form-control-sm mono cbm-q" value="120"></div>
              <div class="col"><label class="small text-muted">Berat/Ktn (kg)</label><input type="number" step="0.1" class="form-control form-control-sm mono cbm-w" value="18.5"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div class="col-lg-4">
      <div class="card-clean p-3">
        <h2 class="h6 fw-bold mb-3">Utilisasi Kontainer</h2>
        <?php foreach (['20GP' => "20' GP (28 m³ / 21.7 t)", '40GP' => "40' GP (58 m³ / 26.7 t)", '40HC' => "40' HC (68 m³ / 26.5 t)"] as $k => $lbl): ?>
          <div class="mb-3">
            <div class="small fw-semibold mb-1"><?= e($lbl) ?></div>
            <div class="d-flex justify-content-between small text-muted"><span>Volume</span><span id="txtCbm<?= $k ?>" class="mono">0%</span></div>
            <div class="progress mb-1" style="height: 6px;"><div id="barCbm<?= $k ?>" class="progress-bar bg-info" style="width: 0%"></div></div>
            <div class="d-flex justify-content-between small text-muted"><span>Berat</span><span id="txtKg<?= $k ?>" class="mono">0%</span></div>
            <div class="progress" style="height: 6px;"><div id="barKg<?= $k ?>" class="progress-bar bg-success" style="width: 0%"></div></div>
          </div>
        <?php endforeach; ?>
      </div>
    </div>
  </div>
</div>

<?php

declare(strict_types=1);

use PabeanHub\Domain\CbmMath;
use PabeanHub\Domain\Format;

$initRows = [
    ['label' => 'Karton Inverter Tipe A', 'length_cm' => 60, 'width_cm' => 45, 'height_cm' => 40, 'qty' => 120, 'weight_per_carton_kg' => 18.5],
    ['label' => 'Karton Panel Kontrol', 'length_cm' => 80, 'width_cm' => 60, 'height_cm' => 55, 'qty' => 40, 'weight_per_carton_kg' => 26],
];
$res = CbmMath::calculate($initRows);
$firstFit = '';
foreach ($res['containers'] as $c) {
    if ($c['fits_single']) {
        $firstFit = $c['spec']['code'];
        break;
    }
}
?>
<div id="cbm-page" class="stack-lg">
  <div class="page-header" style="margin-bottom:0">
    <div>
      <h1 class="page-title">Kalkulator CBM &amp; Kapasitas Kontainer</h1>
      <p class="page-subtitle">Hitung volume kubikasi (CBM), berat volumetrik Air Cargo (÷6.000), chargeable weight LCL (W/M), dan utilisasi 20GP / 40GP / 40HC.</p>
    </div>
    <button id="btn-add-cbm-row" type="button" class="btn btn-primary">+ Tambah Dimensi</button>
  </div>

  <div class="grid-4">
    <div class="kpi-card">
      <div class="kpi-label">Total Kubikasi</div>
      <div id="cbm-total" class="kpi-value mono"><?= number_format($res['total_cbm'], 2) ?> m³</div>
      <div id="cbm-cartons" class="kpi-meta"><?= $res['total_cartons'] ?> total karton/palet</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Total Berat Aktual</div>
      <div id="cbm-weight" class="kpi-value mono"><?= e(Format::number($res['total_weight_kg'])) ?> kg</div>
      <div id="cbm-tons" class="kpi-meta"><?= number_format($res['total_weight_kg'] / 1000, 2) ?> metrik ton</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Chargeable Air (÷6000)</div>
      <div id="cbm-air" class="kpi-value mono"><?= e(Format::number($res['air_chargeable_kg'])) ?> kg</div>
      <div id="cbm-air-vol" class="kpi-meta">Volumetrik: <?= e(Format::number($res['air_volumetric_kg'])) ?> kg</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Chargeable Sea LCL</div>
      <div id="cbm-lcl" class="kpi-value mono"><?= number_format($res['sea_lcl_chargeable_wm'], 2) ?> R/T</div>
      <div class="kpi-meta">Basis W/M (1 ton = 1 CBM)</div>
    </div>
  </div>

  <div class="notice notice-teal">
    <span id="cbm-recommendation" class="font-semibold"><?= e($res['recommendation']) ?></span>
  </div>

  <div class="grid-calc">
    <section class="surface">
      <div class="surface-header">
        <h2 class="surface-title">Daftar Dimensi Kemasan</h2>
        <span class="text-xs text-muted">Satuan: cm &amp; kg</span>
      </div>
      <div id="cbm-rows-list">
        <?php foreach ($initRows as $idx => $row): ?>
          <div class="item-editor-row cbm-row">
            <div style="display:flex;gap:10px;align-items:center">
              <input class="input input-sm cbm-label" style="flex:1;min-width:0" value="<?= e($row['label']) ?>">
              <span class="badge badge-teal mono cbm-row-badge" style="flex-shrink:0"><?= number_format($res['row_metrics'][$idx]['row_cbm'], 2) ?>&nbsp;m³</span>
              <button type="button" class="btn btn-ghost btn-icon" style="height:30px;width:30px;flex-shrink:0" data-remove-row=".cbm-row" aria-label="Hapus baris">✕</button>
            </div>
            <div class="form-grid-5">
              <div class="field"><label class="field-label">P (cm)</label><input type="number" min="0" class="input input-sm mono cbm-l" value="<?= e($row['length_cm']) ?>"></div>
              <div class="field"><label class="field-label">L (cm)</label><input type="number" min="0" class="input input-sm mono cbm-w" value="<?= e($row['width_cm']) ?>"></div>
              <div class="field"><label class="field-label">T (cm)</label><input type="number" min="0" class="input input-sm mono cbm-h" value="<?= e($row['height_cm']) ?>"></div>
              <div class="field"><label class="field-label">Qty</label><input type="number" min="0" class="input input-sm mono cbm-qty" value="<?= e($row['qty']) ?>"></div>
              <div class="field"><label class="field-label">Kg/Ktn</label><input type="number" min="0" step="0.1" class="input input-sm mono cbm-wt" value="<?= e($row['weight_per_carton_kg']) ?>"></div>
            </div>
          </div>
        <?php endforeach; ?>
      </div>
    </section>

    <section class="surface surface-pad stack-md">
      <div>
        <h2 class="surface-title">Estimasi Utilisasi Kontainer</h2>
        <p class="text-xs text-muted">Menggunakan kapasitas muat praktis agar estimasi ruang susun aman.</p>
      </div>
      <?php foreach ($res['containers'] as $c): ?>
        <?php $code = $c['spec']['code']; $isRec = $code === $firstFit; ?>
        <div id="cnt-<?= e($code) ?>-card" class="container-meter-card <?= $isRec ? 'recommended' : '' ?>">
          <div class="row-between" style="margin-bottom:8px">
            <div>
              <div class="font-semibold text-sm"><?= e($c['spec']['label']) ?></div>
              <div class="text-xs text-muted mono"><?= e($c['spec']['inner_dims']) ?> • Praktis <?= e($c['spec']['practical_cbm']) ?>&nbsp;m³</div>
            </div>
            <span id="cnt-<?= e($code) ?>-qty" class="badge <?= $c['fits_single'] ? ($isRec ? 'badge-teal' : 'badge-green') : 'badge-amber' ?>"><?= $c['containers_needed'] ?>× unit</span>
          </div>
          <div class="stack-sm" style="gap:6px">
            <div>
              <div class="row-between text-xs" style="margin-bottom:2px"><span class="text-secondary">Ruang (CBM)</span><span id="cnt-<?= e($code) ?>-vol" class="mono"><?= number_format($c['volume_fill_pct'], 1) ?>%</span></div>
              <div class="progress-track" style="height:6px"><div id="cnt-<?= e($code) ?>-vbar" class="progress-fill <?= $c['volume_fill_pct'] > 100 ? 'red' : '' ?>" style="width:<?= min(100, $c['volume_fill_pct']) ?>%"></div></div>
            </div>
            <div>
              <div class="row-between text-xs" style="margin-bottom:2px"><span class="text-secondary">Payload (<?= e(Format::number($c['spec']['max_payload_kg'])) ?> kg)</span><span id="cnt-<?= e($code) ?>-wt" class="mono"><?= number_format($c['weight_fill_pct'], 1) ?>%</span></div>
              <div class="progress-track" style="height:6px"><div id="cnt-<?= e($code) ?>-wbar" class="progress-fill <?= $c['weight_fill_pct'] > 100 ? 'red' : 'blue' ?>" style="width:<?= min(100, $c['weight_fill_pct']) ?>%"></div></div>
            </div>
          </div>
        </div>
      <?php endforeach; ?>
    </section>
  </div>
</div>

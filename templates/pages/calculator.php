<?php

declare(strict_types=1);

use PabeanHub\Domain\Format;

$prefillHs = (string) ($_GET['hs'] ?? '8504.40.90');
$prefillMfn = (string) ($_GET['mfn'] ?? '5');
$prefillFta = (string) ($_GET['fta'] ?? '0');
$prefillBmt = (string) ($_GET['bmt'] ?? '0');
$prefillDesc = (string) ($_GET['desc'] ?? 'Barang Impor');
$usdRate = (float) ($ratesMap['USD'] ?? 18430);
?>
<div class="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-3">
  <div>
    <h1 class="h4 fw-bold mb-1">Kalkulator Bea Masuk &amp; PDRI</h1>
    <p class="text-muted small mb-0">
      Otomatis menggunakan <strong>Kurs Pajak (NDPBM) live</strong> dari Kemenkeu (<?= e($settings['kurs_kmk'] ?: 'lokal') ?>).
    </p>
  </div>
  <a href="<?= e(app_url('rates')) ?>" class="btn btn-sm btn-outline-secondary">
    <i class="bi bi-currency-exchange me-1"></i>Cek Kurs Pajak
  </a>
</div>

<form id="dutyCalcForm" method="post" action="/">
  <?= csrf_field() ?>
  <input type="hidden" name="action" value="save_calculation">
  <div class="row g-3">
    <div class="col-lg-8">
      <div class="card-clean p-3 mb-3">
        <h2 class="h6 fw-bold mb-3">Parameter Nilai Pabean &amp; Pajak</h2>
        <div class="row g-2">
          <div class="col-md-6">
            <label class="form-label small fw-semibold">Judul Simulasi</label>
            <input type="text" name="title" class="form-control form-control-sm" value="Simulasi <?= e($prefillHs) ?>">
          </div>
          <div class="col-md-6">
            <label class="form-label small fw-semibold">Tautkan ke Project (Opsional)</label>
            <select name="project_id" class="form-select form-select-sm">
              <option value="">— Tanpa tautan project —</option>
              <?php foreach ($projects as $p): ?>
                <option value="<?= (int) $p['id'] ?>"><?= e($p['project_code']) ?> — <?= e($p['project_name']) ?></option>
              <?php endforeach; ?>
            </select>
          </div>
          <div class="col-md-3">
            <label class="form-label small fw-semibold">Incoterm</label>
            <select id="calcIncoterm" name="incoterm" class="form-select form-select-sm">
              <?php foreach (['FOB', 'CIF', 'CFR', 'EXW', 'DAP', 'DDP'] as $inc): ?>
                <option value="<?= e($inc) ?>"><?= e($inc) ?></option>
              <?php endforeach; ?>
            </select>
          </div>
          <div class="col-md-3">
            <label class="form-label small fw-semibold">Valuta</label>
            <select id="calcCurrency" name="currency" class="form-select form-select-sm">
              <?php foreach ($exchangeRates as $r): ?>
                <option value="<?= e($r['currency_code']) ?>" <?= $r['currency_code'] === 'USD' ? 'selected' : '' ?>>
                  <?= e($r['currency_code']) ?>
                </option>
              <?php endforeach; ?>
            </select>
          </div>
          <div class="col-md-3">
            <label class="form-label small fw-semibold">Kurs Pajak (1 Unit)</label>
            <input type="number" step="0.0001" min="0" id="calcNdpbm" name="ndpbm" class="form-control form-control-sm mono" value="<?= number_format($usdRate, 2, '.', '') ?>">
          </div>
          <div class="col-md-3">
            <label class="form-label small fw-semibold">Total Unit (HPP)</label>
            <input type="number" min="1" id="calcUnits" name="total_units" class="form-control form-control-sm mono" value="100">
          </div>
          <div class="col-md-4">
            <label class="form-label small fw-semibold">Inland Asal (EXW)</label>
            <input type="number" step="0.01" min="0" id="calcInland" name="inland_origin" class="form-control form-control-sm mono" value="0">
          </div>
          <div class="col-md-4">
            <label class="form-label small fw-semibold">Freight</label>
            <input type="number" step="0.01" min="0" id="calcFreight" name="freight" class="form-control form-control-sm mono" value="1500">
          </div>
          <div class="col-md-4">
            <label class="form-label small fw-semibold d-flex justify-content-between">
              <span>Asuransi</span>
              <span class="form-check form-check-inline m-0">
                <input type="checkbox" id="calcAutoIns" name="auto_insurance" value="1" class="form-check-input" checked>
                <label class="form-check-label text-muted fw-normal" for="calcAutoIns">Auto 0,5%</label>
              </span>
            </label>
            <input type="number" step="0.01" min="0" id="calcInsurance" name="insurance" class="form-control form-control-sm mono" value="0">
          </div>
          <div class="col-md-4">
            <label class="form-label small fw-semibold">Skema PPN</label>
            <select id="calcPpnMode" name="ppn_mode" class="form-select form-select-sm">
              <option value="DPP_NILAI_LAIN">PPN 12% × DPP 11/12 (Efektif 11%)</option>
              <option value="PPN_11">PPN 11%</option>
              <option value="PPN_12">PPN 12%</option>
              <option value="BEBAS">Bebas / Ditangguhkan (0%)</option>
            </select>
          </div>
          <div class="col-md-4">
            <label class="form-label small fw-semibold">Skema PPh 22</label>
            <select id="calcPphMode" name="pph22_mode" class="form-select form-select-sm">
              <option value="API_2_5">API (2,5%)</option>
              <option value="NON_API_7_5">Non-API (7,5%)</option>
              <option value="KHUSUS_10">Barang Tertentu (10%)</option>
              <option value="BEBAS_0">Bebas / SKB (0%)</option>
            </select>
          </div>
          <div class="col-md-4 d-flex align-items-end">
            <div class="form-check mb-1">
              <input class="form-check-input" type="checkbox" id="calcUseFta" name="use_fta" value="1" checked>
              <label class="form-check-label small fw-semibold" for="calcUseFta">Gunakan Tarif ECOO / FTA</label>
            </div>
          </div>
        </div>
      </div>

      <div class="card-clean p-3 mb-3">
        <div class="d-flex justify-content-between align-items-center mb-2">
          <h2 class="h6 fw-bold mb-0">Pos Barang (Multi-HS)</h2>
          <button type="button" id="btnAddHsRow" class="btn btn-sm btn-outline-dark"><i class="bi bi-plus-lg me-1"></i>Tambah Pos</button>
        </div>
        <div id="hsRowsContainer" class="d-flex flex-column gap-2">
          <div class="calc-hs-row border rounded p-2 bg-light">
            <div class="row g-2 align-items-end">
              <div class="col-md-3">
                <label class="form-label small mb-0 text-muted">HS Code</label>
                <input type="text" name="item_hs[]" class="form-control form-control-sm mono" value="<?= e($prefillHs) ?>">
              </div>
              <div class="col-md-5">
                <label class="form-label small mb-0 text-muted">Uraian</label>
                <input type="text" name="item_desc[]" class="form-control form-control-sm" value="<?= e($prefillDesc) ?>">
              </div>
              <div class="col-md-3">
                <label class="form-label small mb-0 text-muted">Nilai Barang (Valuta)</label>
                <input type="number" step="0.01" min="0" name="item_val[]" class="form-control form-control-sm mono hs-val" value="25000">
              </div>
              <div class="col-md-1 text-end">
                <button type="button" class="btn btn-sm btn-outline-danger btn-remove-hs" title="Hapus"><i class="bi bi-trash"></i></button>
              </div>
              <div class="col-md-4">
                <label class="form-label small mb-0 text-muted">BM MFN (%)</label>
                <input type="number" step="0.1" min="0" name="item_mfn[]" class="form-control form-control-sm mono hs-mfn" value="<?= e($prefillMfn) ?>">
              </div>
              <div class="col-md-4">
                <label class="form-label small mb-0 text-muted">BM FTA/ECOO (%)</label>
                <input type="number" step="0.1" min="0" name="item_fta[]" class="form-control form-control-sm mono hs-fta" value="<?= e($prefillFta) ?>">
              </div>
              <div class="col-md-4">
                <label class="form-label small mb-0 text-muted">BMT / BMAD (%)</label>
                <input type="number" step="0.1" min="0" name="item_bmt[]" class="form-control form-control-sm mono hs-bmt" value="<?= e($prefillBmt) ?>">
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="card-clean p-3">
        <h2 class="h6 fw-bold mb-2">Biaya Lokal / Pelabuhan (IDR)</h2>
        <div class="row g-2">
          <?php foreach ([
            ['D/O, THC & Adm Pelayaran', 5800000],
            ['Penumpukan TPS & Lift On/Off', 2200000],
            ['Trucking Pelabuhan ke Gudang', 3650000],
            ['Biaya Administrasi / Dokumen Internal', 750000],
          ] as $lc): ?>
            <div class="col-md-6">
              <div class="input-group input-group-sm">
                <input type="text" name="lc_label[]" class="form-control" value="<?= e($lc[0]) ?>">
                <input type="number" min="0" name="lc_amount[]" class="form-control mono lc-amt" value="<?= $lc[1] ?>" style="max-width: 130px;">
              </div>
            </div>
          <?php endforeach; ?>
        </div>
      </div>
    </div>

    <div class="col-lg-4">
      <div class="card-clean p-3 position-sticky" style="top: 74px;">
        <h2 class="h6 fw-bold mb-3">Ringkasan Pungutan &amp; HPP</h2>
        <div class="d-flex justify-content-between py-1 border-bottom small">
          <span class="text-muted">CIF (Valuta)</span>
          <span id="resCifFx" class="mono fw-semibold">—</span>
        </div>
        <div class="d-flex justify-content-between py-1 border-bottom small">
          <span class="text-muted">Nilai Pabean (CIF IDR)</span>
          <span id="resCifIdr" class="mono fw-semibold">—</span>
        </div>
        <div class="d-flex justify-content-between py-1 border-bottom small">
          <span class="text-muted">Bea Masuk (BM)</span>
          <span id="resBm" class="mono">—</span>
        </div>
        <div class="d-flex justify-content-between py-1 border-bottom small">
          <span class="text-muted">BMT / BMAD</span>
          <span id="resBmt" class="mono">—</span>
        </div>
        <div class="d-flex justify-content-between py-1 border-bottom small">
          <span class="text-muted">PPN Impor</span>
          <span id="resPpn" class="mono">—</span>
        </div>
        <div class="d-flex justify-content-between py-1 border-bottom small">
          <span class="text-muted">PPh Pasal 22</span>
          <span id="resPph" class="mono">—</span>
        </div>
        <div class="d-flex justify-content-between py-2 border-bottom fw-bold">
          <span>Total Billing Negara</span>
          <span id="resBilling" class="mono text-danger">—</span>
        </div>
        <div class="d-flex justify-content-between py-1 border-bottom small">
          <span class="text-muted">Biaya Lokal</span>
          <span id="resLocal" class="mono">—</span>
        </div>
        <div class="d-flex justify-content-between align-items-baseline gap-2 py-2 fw-bold">
          <span class="text-nowrap">Total Landed Cost</span>
          <span id="resLanded" class="mono text-dark text-nowrap">—</span>
        </div>
        <div class="d-flex justify-content-between py-1 small mb-2">
          <span class="text-muted">HPP per Unit</span>
          <span id="resPerUnit" class="mono fw-semibold">—</span>
        </div>
        <div class="alert alert-success py-2 px-2 small mb-3">
          Hemat ECOO/FTA vs MFN: <strong id="resSavings" class="mono">Rp 0</strong>
        </div>
        <button type="submit" class="btn btn-teal btn-sm w-100"><i class="bi bi-save me-1"></i>Simpan ke Riwayat</button>
      </div>
    </div>
  </div>
</form>

<?php if (!empty($calculations)): ?>
  <div class="card-clean mt-4 overflow-hidden">
    <div class="p-3 border-bottom"><h2 class="h6 fw-bold mb-0">Riwayat Kalkulasi Tersimpan</h2></div>
    <div class="table-responsive">
      <table class="table table-sm align-middle mb-0 small">
        <thead class="table-light">
          <tr><th>Judul</th><th>Kurs</th><th class="text-end">Billing</th><th class="text-end">Landed Cost</th><th class="text-end">Aksi</th></tr>
        </thead>
        <tbody>
          <?php foreach ($calculations as $calc): ?>
            <tr>
              <td><?= e($calc['title']) ?></td>
              <td class="mono"><?= e($calc['currency']) ?> <?= number_format((float) $calc['ndpbm'], 0, ',', '.') ?></td>
              <td class="text-end mono"><?= e(Format::idr((float) $calc['total_billing_idr'])) ?></td>
              <td class="text-end mono fw-semibold"><?= e(Format::idr((float) $calc['total_landed_cost_idr'])) ?></td>
              <td class="text-end">
                <form method="post" action="/">
                  <?= csrf_field() ?>
                  <input type="hidden" name="action" value="delete_calculation">
                  <input type="hidden" name="id" value="<?= (int) $calc['id'] ?>">
                  <button type="submit" class="btn btn-sm btn-outline-danger py-0 px-2"><i class="bi bi-trash"></i></button>
                </form>
              </td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  </div>
<?php endif; ?>

<script id="liveRatesJson" type="application/json"><?= json_encode($ratesMap) ?></script>

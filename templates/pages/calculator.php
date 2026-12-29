<?php

declare(strict_types=1);

use PabeanHub\Domain\Constants;
use PabeanHub\Domain\CustomsMath;
use PabeanHub\Domain\Format;
use PabeanHub\Domain\WhatsApp;

$loadedHs = null;
$hsParam = get_str($_GET, 'hs');
if ($hsParam !== '') {
    $loadedHs = $repo->getHsCode($hsParam);
}

$initTitle = $loadedHs
    ? "Simulasi {$loadedHs['code']} ({$loadedHs['category']})"
    : 'Simulasi Impor Inverter Industri (Shekou → Priok)';
$initCurrency = 'USD';
$initNdpbm = (float) ($ndpbmRates[$initCurrency] ?? 15850);
$initItems = $loadedHs
    ? [[
        'hs_code' => $loadedHs['code'],
        'description' => $loadedHs['description'],
        'goods_value' => 25000,
        'bm_mfn_rate' => (float) $loadedHs['bm_mfn'],
        'bm_fta_rate' => (float) $loadedHs['bm_fta'],
        'bmt_rate' => (float) $loadedHs['bmt'],
    ]]
    : [
        ['hs_code' => '8504.40.90', 'description' => 'Inverter & Power Supply Industri', 'goods_value' => 48000, 'bm_mfn_rate' => 5, 'bm_fta_rate' => 0, 'bmt_rate' => 0],
        ['hs_code' => '8422.40.00', 'description' => 'Unit Aksesori Pengemas Otomatis', 'goods_value' => 18210, 'bm_mfn_rate' => 5, 'bm_fta_rate' => 0, 'bmt_rate' => 0],
    ];
$initLocal = [
    ['label' => 'D/O, THC & Adm Pelayaran', 'amount_idr' => 5800000],
    ['label' => 'Penumpukan TPS & Lift On/Off', 'amount_idr' => 2200000],
    ['label' => 'Trucking Pelabuhan → Gudang', 'amount_idr' => 3650000],
    ['label' => 'Jasa PPJK & EDI Handling', 'amount_idr' => 2200000],
];

$calcResult = CustomsMath::calculate([
    'incoterm' => 'FOB',
    'ndpbm' => $initNdpbm,
    'freight' => 1850,
    'auto_insurance' => true,
    'ppn_mode' => 'DPP_NILAI_LAIN',
    'pph22_mode' => 'API_2_5',
    'use_fta' => true,
    'items' => $initItems,
    'local_charges' => $initLocal,
    'total_units' => 120,
]);
$act = $calcResult['active_totals'];
$waEstimate = WhatsApp::dutyEstimate($initTitle, 'FOB', $initCurrency, $initNdpbm, true, $calcResult);
?>
<div class="stack-lg">
  <div class="page-header no-print" style="margin-bottom:0">
    <div>
      <h1 class="page-title">Kalkulator Bea Masuk, PDRI &amp; Landed Cost</h1>
      <p class="page-subtitle">Perhitungan real-time multi-HS Code, konversi Incoterms ke CIF, pembulatan Rp 1.000 ala DJBC, dan komparasi tarif MFN vs SKA/FTA.</p>
    </div>
    <div class="page-actions">
      <button type="submit" form="customs-calc-form" class="btn btn-secondary">Simpan Riwayat</button>
      <button type="button" class="btn btn-secondary" onclick="window.print()">Cetak</button>
      <button id="btn-copy-calc-wa" type="button" class="btn btn-teal" data-copy-text="<?= e($waEstimate) ?>" data-copy-msg="Ringkasan estimasi pajak disalin (format WA).">Salin WA</button>
    </div>
  </div>

  <div class="notice notice-amber no-print">
    <span><strong>Perhatian Regulasi:</strong> Kurs NDPBM Kemenkeu berubah mingguan dan tarif BTKI/BMT/Lartas mengikuti ketentuan PMK &amp; INSW terbaru. Pastikan memverifikasi ulang sebelum submit PIB di CEISA 4.0.</span>
  </div>

  <form id="customs-calc-form" method="post" action="/" class="grid-calc" data-rates="<?= e(json_encode($ndpbmRates)) ?>">
    <?= csrf_field() ?>
    <input type="hidden" name="action" value="save_calculation">

    <div class="stack-md no-print">
      <section class="surface surface-pad stack-md">
        <div class="row-between" style="flex-wrap:wrap">
          <h2 class="surface-title">Parameter Nilai Pabean &amp; Pajak</h2>
          <div class="tabs">
            <label class="tab-btn" style="cursor:pointer"><input type="radio" name="use_fta" value="0" style="margin-right:4px">MFN (Umum)</label>
            <label class="tab-btn active" style="cursor:pointer"><input type="radio" name="use_fta" value="1" checked style="margin-right:4px">SKA / FTA</label>
          </div>
        </div>

        <div class="field">
          <label class="field-label" for="calc-title">Referensi / Nama Simulasi</label>
          <input id="calc-title" name="title" class="input" value="<?= e($initTitle) ?>">
        </div>

        <div class="form-grid-4">
          <div class="field">
            <label class="field-label" for="calc-incoterm">Incoterm</label>
            <select id="calc-incoterm" name="incoterm" class="select">
              <?php foreach (Constants::INCOTERMS as $inc): ?>
                <option value="<?= e($inc) ?>" <?= $inc === 'FOB' ? 'selected' : '' ?>><?= e($inc) ?></option>
              <?php endforeach; ?>
            </select>
          </div>
          <div class="field">
            <label class="field-label" for="calc-currency">Valuta</label>
            <select id="calc-currency" name="currency" class="select">
              <?php foreach (Constants::CURRENCIES as $cur): ?>
                <option value="<?= e($cur) ?>" <?= $cur === $initCurrency ? 'selected' : '' ?>><?= e($cur) ?></option>
              <?php endforeach; ?>
            </select>
          </div>
          <div class="field">
            <label class="field-label" for="calc-ndpbm">Kurs NDPBM (IDR)</label>
            <input id="calc-ndpbm" name="ndpbm" type="number" step="0.1" min="1" class="input mono" value="<?= e($initNdpbm) ?>">
          </div>
          <div class="field">
            <label class="field-label" for="calc-units">Total Qty (Unit)</label>
            <input id="calc-units" name="total_units" type="number" min="1" class="input mono" value="120">
          </div>
        </div>

        <div id="wrap-logistics" class="form-grid-3">
          <div id="wrap-inland" class="field" style="display:none">
            <label class="field-label" for="calc-inland">Inland Origin (<span class="js-cur-label">USD</span>)</label>
            <input id="calc-inland" name="inland_origin" type="number" min="0" step="0.01" class="input mono" value="0">
          </div>
          <div id="wrap-freight" class="field">
            <label class="field-label" for="calc-freight">Ocean / Air Freight (<span class="js-cur-label">USD</span>)</label>
            <input id="calc-freight" name="freight" type="number" min="0" step="0.01" class="input mono" value="1850">
          </div>
          <div class="field">
            <div class="row-between" style="gap:6px;flex-wrap:nowrap">
              <label class="field-label" for="calc-ins" style="white-space:nowrap">Asuransi (<span class="js-cur-label">USD</span>)</label>
              <label class="text-xs text-muted" style="display:flex;align-items:center;gap:4px;white-space:nowrap;cursor:pointer">
                <input id="calc-auto-ins" name="auto_insurance" value="1" type="checkbox" checked> Auto 0,5%
              </label>
            </div>
            <input id="calc-ins" name="insurance" type="number" min="0" step="0.01" class="input mono" value="<?= e(number_format($calcResult['effective_insurance'], 2, '.', '')) ?>" disabled>
          </div>
        </div>

        <div class="form-grid-2">
          <div class="field">
            <label class="field-label" for="calc-ppn-mode">Skema PPN Impor</label>
            <select id="calc-ppn-mode" name="ppn_mode" class="select">
              <?php foreach (Constants::PPN_MODES as $mk => $mv): ?>
                <option value="<?= e($mk) ?>" <?= $mk === 'DPP_NILAI_LAIN' ? 'selected' : '' ?>><?= e($mv['label']) ?></option>
              <?php endforeach; ?>
            </select>
          </div>
          <div class="field">
            <label class="field-label" for="calc-pph-mode">Tarif PPh Pasal 22 Impor</label>
            <select id="calc-pph-mode" name="pph22_mode" class="select">
              <?php foreach (Constants::PPH22_MODES as $pk => $pv): ?>
                <option value="<?= e($pk) ?>" <?= $pk === 'API_2_5' ? 'selected' : '' ?>><?= e($pv['label']) ?></option>
              <?php endforeach; ?>
            </select>
          </div>
        </div>
      </section>

      <section class="surface">
        <div class="surface-header">
          <div>
            <h2 class="surface-title">Pos Barang / Multi-HS Code</h2>
            <p class="text-xs text-muted">Freight &amp; asuransi dialokasikan proporsional per nilai barang.</p>
          </div>
          <button id="btn-add-calc-item" type="button" class="btn btn-secondary btn-sm">+ Tambah Pos</button>
        </div>
        <div id="calc-items-list">
          <?php foreach ($initItems as $idx => $item): ?>
            <div class="item-editor-row">
              <div style="display:flex;gap:10px;align-items:end">
                <div class="field" style="width:132px;flex-shrink:0">
                  <label class="field-label">HS Code #<?= $idx + 1 ?></label>
                  <input name="item_hs[]" class="input input-sm mono" value="<?= e($item['hs_code']) ?>">
                </div>
                <div class="field" style="flex:1;min-width:0">
                  <label class="field-label">Uraian Barang</label>
                  <input name="item_desc[]" class="input input-sm" value="<?= e($item['description']) ?>">
                </div>
                <button type="button" class="btn btn-ghost btn-icon" style="height:31px;width:31px;flex-shrink:0" data-remove-row=".item-editor-row" aria-label="Hapus pos">✕</button>
              </div>
              <div class="form-grid-4">
                <div class="field"><label class="field-label">Nilai (<span class="js-cur-label">USD</span>)</label><input name="item_val[]" type="number" step="0.01" min="0" class="input input-sm mono" value="<?= e($item['goods_value']) ?>"></div>
                <div class="field"><label class="field-label">BM MFN (%)</label><input name="item_mfn[]" type="number" step="0.5" min="0" class="input input-sm mono" value="<?= e($item['bm_mfn_rate']) ?>"></div>
                <div class="field"><label class="field-label">BM FTA (%)</label><input name="item_fta[]" type="number" step="0.5" min="0" class="input input-sm mono" value="<?= e($item['bm_fta_rate']) ?>"></div>
                <div class="field"><label class="field-label">BMT (%)</label><input name="item_bmt[]" type="number" step="0.5" min="0" class="input input-sm mono" value="<?= e($item['bmt_rate']) ?>"></div>
              </div>
            </div>
          <?php endforeach; ?>
        </div>
      </section>

      <section class="surface">
        <div class="surface-header">
          <h2 class="surface-title">Biaya Lokal, Pelabuhan &amp; Jasa PPJK</h2>
          <button id="btn-add-local-charge" type="button" class="btn btn-secondary btn-sm">+ Tambah Biaya</button>
        </div>
        <div id="local-charges-list" class="surface-body stack-sm">
          <?php foreach ($initLocal as $lc): ?>
            <div class="lc-row" style="display:flex;gap:10px;align-items:center">
              <input name="lc_label[]" class="input input-sm" style="flex:1" value="<?= e($lc['label']) ?>">
              <div class="input-prefix-wrap" style="width:170px">
                <span class="input-prefix">Rp</span>
                <input name="lc_amount[]" type="number" min="0" step="50000" class="input input-sm mono" value="<?= e($lc['amount_idr']) ?>">
              </div>
              <button type="button" class="btn btn-ghost btn-icon" data-remove-row=".lc-row" aria-label="Hapus biaya">✕</button>
            </div>
          <?php endforeach; ?>
        </div>
      </section>
    </div>

    <div class="stack-md sticky-panel">
      <section class="surface surface-pad print-sheet stack-md">
        <div>
          <div class="row-between" style="margin-bottom:4px">
            <span id="res-scheme-badge" class="badge badge-teal">Skema SKA / FTA</span>
            <span id="res-meta" class="mono text-xs text-muted">FOB • USD</span>
          </div>
          <h2 class="surface-title" style="font-size:1.05rem">Ringkasan Pungutan &amp; Landed Cost</h2>
        </div>

        <div>
          <div class="summary-row"><span class="text-secondary">Nilai Barang</span><span id="res-goods" class="mono font-medium"><?= e(Format::fx($calcResult['total_goods_foreign'], $initCurrency)) ?></span></div>
          <div class="summary-row"><span class="font-semibold">Total CIF (Nilai Pabean)</span><span id="res-cif-idr" class="mono font-semibold"><?= e(Format::idr($calcResult['cif_idr'])) ?></span></div>
        </div>
        <div class="divider-line" style="margin:2px 0"></div>
        <div>
          <div class="summary-row"><span class="text-secondary">Bea Masuk (BM)</span><span id="res-bm" class="mono font-medium"><?= e(Format::idr($act['bm_idr'])) ?></span></div>
          <div id="res-bmt-row" class="summary-row" style="display:<?= $act['bmt_idr'] > 0 ? 'flex' : 'none' ?>"><span class="text-secondary">BMT (BMAD/BMTP)</span><span id="res-bmt" class="mono font-medium"><?= e(Format::idr($act['bmt_idr'])) ?></span></div>
          <div class="summary-row"><span class="text-secondary">Nilai Impor (DPP)</span><span id="res-dpp" class="mono"><?= e(Format::idr($act['nilai_impor_idr'])) ?></span></div>
          <div class="summary-row"><span class="text-secondary">PPN Impor</span><span id="res-ppn" class="mono font-medium"><?= e(Format::idr($act['ppn_idr'])) ?></span></div>
          <div class="summary-row"><span class="text-secondary">PPh Pasal 22</span><span id="res-pph" class="mono font-medium"><?= e(Format::idr($act['pph22_idr'])) ?></span></div>
          <div class="summary-row total"><span>Billing DJBC</span><span id="res-billing" class="mono" style="color:var(--teal-700)"><?= e(Format::idr($act['total_billing_idr'])) ?></span></div>
          <div class="summary-row" style="padding-top:2px"><span class="text-xs text-muted">Beban Pajak Efektif atas CIF</span><span id="res-eff-pct" class="mono text-xs font-semibold"><?= number_format($calcResult['effective_tax_rate_pct'], 2) ?>%</span></div>
        </div>
        <div class="divider-line" style="margin:2px 0"></div>
        <div>
          <div class="summary-row"><span class="text-secondary">Biaya Lokal &amp; PPJK</span><span id="res-local" class="mono font-medium"><?= e(Format::idr($calcResult['local_charges_total_idr'])) ?></span></div>
          <div class="summary-row total"><span>Total Landed Cost</span><span id="res-landed" class="mono"><?= e(Format::idr($calcResult['total_landed_cost_idr'])) ?></span></div>
          <div class="summary-row" style="padding-top:2px"><span class="text-xs text-muted">Harga Modal / Unit</span><span id="res-unit-cost" class="mono text-xs font-semibold"><?= e(Format::idr($calcResult['unit_landed_cost_idr'])) ?></span></div>
        </div>

        <div class="surface" style="background:var(--bg-subtle);padding:14px">
          <div class="row-between" style="margin-bottom:8px">
            <span class="text-xs font-semibold">MFN vs SKA/FTA</span>
            <span id="res-savings" class="badge badge-green">Hemat <?= e(Format::idr($calcResult['savings_idr'])) ?></span>
          </div>
          <div class="stack-sm">
            <div>
              <div class="row-between text-xs" style="margin-bottom:3px"><span class="text-muted">Tanpa SKA (MFN)</span><span id="res-mfn-total" class="mono"><?= e(Format::idr($calcResult['mfn_totals']['total_billing_idr'])) ?></span></div>
              <div class="progress-track" style="height:6px"><div class="progress-fill amber" style="width:100%"></div></div>
            </div>
            <div>
              <div class="row-between text-xs" style="margin-bottom:3px"><span class="text-muted">Dengan SKA (FTA)</span><span id="res-fta-total" class="mono"><?= e(Format::idr($calcResult['fta_totals']['total_billing_idr'])) ?></span></div>
              <div class="progress-track" style="height:6px"><div id="res-fta-bar" class="progress-fill green" style="width:<?= $calcResult['mfn_totals']['total_billing_idr'] > 0 ? (int) round(($calcResult['fta_totals']['total_billing_idr'] / $calcResult['mfn_totals']['total_billing_idr']) * 100) : 0 ?>%"></div></div>
            </div>
          </div>
        </div>
      </section>

      <?php if ($savedCalculations !== []): ?>
        <section class="surface no-print">
          <div class="surface-header"><h2 class="surface-title" style="font-size:.88rem">Riwayat Kalkulasi (<?= count($savedCalculations) ?>)</h2></div>
          <?php foreach (array_slice($savedCalculations, 0, 5) as $sc): ?>
            <div class="watch-item" style="cursor:default">
              <div style="min-width:0">
                <div class="text-sm font-medium truncate"><?= e($sc['title']) ?></div>
                <div class="text-xs text-muted mono">Billing <?= e(Format::idr((int) $sc['total_billing_idr'])) ?> • <?= !empty($sc['fta_applied']) ? 'FTA' : 'MFN' ?></div>
              </div>
              <form method="post" action="/">
                <?= csrf_field() ?>
                <input type="hidden" name="action" value="delete_calculation">
                <input type="hidden" name="id" value="<?= e($sc['id']) ?>">
                <button type="submit" class="btn btn-ghost btn-icon" aria-label="Hapus riwayat">✕</button>
              </form>
            </div>
          <?php endforeach; ?>
        </section>
      <?php endif; ?>
    </div>
  </form>
</div>

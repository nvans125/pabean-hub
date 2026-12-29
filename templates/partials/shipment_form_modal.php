<?php

declare(strict_types=1);

use PabeanHub\Domain\Constants;
use PabeanHub\Domain\Format;

$s = $editShipment;
$isEdit = $s !== null;
$today = Format::todayIso();
$defaultAju = '000020-000000-' . str_replace('-', '', $today) . '-000' . random_int(100, 999);
?>
<div id="shipment-form-overlay" class="overlay" role="dialog" aria-modal="true" aria-label="Form Shipment">
  <form class="modal" method="post" action="/">
    <?= csrf_field() ?>
    <input type="hidden" name="action" value="save_shipment">
    <input type="hidden" name="return_page" value="<?= e($page) ?>">
    <input type="hidden" name="id" value="<?= e($s['id'] ?? '') ?>">

    <div class="modal-header">
      <h2 class="surface-title" style="font-size:1.05rem"><?= $isEdit ? 'Edit Project / ' . e($s['doc_type']) : 'Tambah Project / Shipment Baru' ?></h2>
      <a href="<?= e(page_url($page, $isEdit ? ($page === 'projects' ? ['selected' => $s['id']] : ['detail' => $s['id']]) : [])) ?>" class="btn btn-ghost btn-icon" style="text-decoration:none" aria-label="Tutup">✕</a>
    </div>

    <div class="modal-body stack-md">
      <div class="form-grid-4">
        <div class="field" style="grid-column:span 2">
          <label class="field-label" for="shp-prj-name">Nama Project *</label>
          <input id="shp-prj-name" name="project_name" class="input" required placeholder="mis. Impor Mesin CNC Cikarang Batch 2" value="<?= e($s['project_name'] ?? '') ?>">
        </div>
        <div class="field">
          <label class="field-label" for="shp-prj-code">Kode Project</label>
          <input id="shp-prj-code" name="project_code" class="input mono" placeholder="Otomatis" value="<?= e($s['project_code'] ?? '') ?>">
        </div>
        <div class="field">
          <label class="field-label" for="shp-target-close">Target Closing</label>
          <input id="shp-target-close" name="target_closing_date" type="date" class="input" value="<?= e($s['target_closing_date'] ?? '') ?>">
        </div>
      </div>

      <div class="form-grid-3">
        <div class="field">
          <label class="field-label" for="shp-dir">Arah</label>
          <select id="shp-dir" name="direction" class="select">
            <option value="import" <?= ($s['direction'] ?? 'import') === 'import' ? 'selected' : '' ?>>Impor</option>
            <option value="export" <?= ($s['direction'] ?? '') === 'export' ? 'selected' : '' ?>>Ekspor</option>
          </select>
        </div>
        <div class="field">
          <label class="field-label" for="shp-doc">Jenis Dokumen</label>
          <select id="shp-doc" name="doc_type" class="select">
            <?php foreach (Constants::DOC_TYPES as $dt): ?>
              <option value="<?= e($dt) ?>" <?= ($s['doc_type'] ?? 'PIB 2.0') === $dt ? 'selected' : '' ?>><?= e($dt) ?></option>
            <?php endforeach; ?>
          </select>
        </div>
        <div class="field">
          <label class="field-label" for="shp-status">Status</label>
          <select id="shp-status" name="status" class="select">
            <?php foreach (Constants::STATUS_ORDER as $st): ?>
              <option value="<?= e($st) ?>" <?= ($s['status'] ?? 'DRAFT') === $st ? 'selected' : '' ?>><?= e(Constants::STATUS_LABELS[$st]) ?></option>
            <?php endforeach; ?>
          </select>
        </div>
      </div>

      <div class="form-grid-2">
        <div class="field">
          <label class="field-label" for="shp-imp">Importir / Eksportir *</label>
          <input id="shp-imp" name="importer_name" class="input" required placeholder="PT Nama Perusahaan" value="<?= e($s['importer_name'] ?? '') ?>">
        </div>
        <div class="field">
          <label class="field-label" for="shp-cp">Supplier / Buyer</label>
          <input id="shp-cp" name="counterparty_name" class="input" placeholder="Nama rekanan luar negeri" value="<?= e($s['counterparty_name'] ?? '') ?>">
        </div>
      </div>

      <div class="form-grid-3">
        <div class="field" style="grid-column:span 2">
          <label class="field-label" for="shp-comm">Uraian Komoditas *</label>
          <input id="shp-comm" name="commodity" class="input" required placeholder="mis. Inverter Industri, Biji Kopi Arabika" value="<?= e($s['commodity'] ?? '') ?>">
        </div>
        <div class="field">
          <label class="field-label" for="shp-hs">HS Code Utama</label>
          <input id="shp-hs" name="hs_code" class="input mono" placeholder="8504.40.90" value="<?= e($s['hs_code'] ?? '') ?>">
        </div>
      </div>

      <div class="form-grid-3">
        <div class="field">
          <label class="field-label" for="shp-aju">No. Aju (26 Digit CEISA)</label>
          <input id="shp-aju" name="no_aju" class="input mono" value="<?= e($s['no_aju'] ?? $defaultAju) ?>">
        </div>
        <div class="field">
          <label class="field-label" for="shp-bl">No. B/L / AWB</label>
          <input id="shp-bl" name="bl_awb" class="input mono" value="<?= e($s['bl_awb'] ?? '') ?>">
        </div>
        <div class="field">
          <label class="field-label" for="shp-bld">Tgl B/L / AWB</label>
          <input id="shp-bld" name="bl_date" type="date" class="input" value="<?= e($s['bl_date'] ?? $today) ?>">
        </div>
      </div>

      <div class="form-grid-4">
        <div class="field">
          <label class="field-label" for="shp-cnt">No. Kontainer</label>
          <input id="shp-cnt" name="container_no" class="input mono" value="<?= e($s['container_no'] ?? '') ?>">
        </div>
        <div class="field">
          <label class="field-label" for="shp-size">Ukuran</label>
          <select id="shp-size" name="container_size" class="select">
            <?php foreach (Constants::CONTAINER_SIZES as $sz): ?>
              <option value="<?= e($sz) ?>" <?= ($s['container_size'] ?? '40HC') === $sz ? 'selected' : '' ?>><?= e($sz) ?></option>
            <?php endforeach; ?>
          </select>
        </div>
        <div class="field">
          <label class="field-label" for="shp-lane">Jalur</label>
          <select id="shp-lane" name="lane" class="select">
            <?php foreach (Constants::LANE_LABELS as $lk => $lv): ?>
              <option value="<?= e($lk) ?>" <?= ($s['lane'] ?? 'BELUM') === $lk ? 'selected' : '' ?>><?= e($lv) ?></option>
            <?php endforeach; ?>
          </select>
        </div>
        <div class="field">
          <label class="field-label" for="shp-pic">PIC Operasional</label>
          <input id="shp-pic" name="pic" class="input" value="<?= e($s['pic'] ?? ($company['default_pic'] ?? '')) ?>">
        </div>
      </div>

      <div class="form-grid-4">
        <div class="field"><label class="field-label">POL (Muat)</label><input name="pol" class="input" value="<?= e($s['pol'] ?? 'Shanghai, CN') ?>"></div>
        <div class="field"><label class="field-label">POD (Bongkar)</label><input name="pod" class="input" value="<?= e($s['pod'] ?? 'Tanjung Priok, ID') ?>"></div>
        <div class="field"><label class="field-label">Negara</label><input name="country" class="input" value="<?= e($s['country'] ?? 'China') ?>"></div>
        <div class="field"><label class="field-label">Vessel / Flight</label><input name="vessel_flight" class="input" value="<?= e($s['vessel_flight'] ?? '') ?>"></div>
      </div>

      <div class="form-grid-4">
        <div class="field">
          <label class="field-label">Incoterm</label>
          <select name="incoterm" class="select">
            <?php foreach (Constants::INCOTERMS as $inc): ?>
              <option value="<?= e($inc) ?>" <?= ($s['incoterm'] ?? 'FOB') === $inc ? 'selected' : '' ?>><?= e($inc) ?></option>
            <?php endforeach; ?>
          </select>
        </div>
        <div class="field">
          <label class="field-label">Valuta</label>
          <select name="currency" class="select">
            <?php foreach (Constants::CURRENCIES as $cur): ?>
              <option value="<?= e($cur) ?>" <?= ($s['currency'] ?? 'USD') === $cur ? 'selected' : '' ?>><?= e($cur) ?></option>
            <?php endforeach; ?>
          </select>
        </div>
        <div class="field"><label class="field-label">Nilai CIF</label><input name="cif_value" type="number" step="0.01" min="0" class="input mono" value="<?= e($s['cif_value'] ?? 0) ?>"></div>
        <div class="field"><label class="field-label">Est. Pungutan (IDR)</label><input name="estimated_duty_idr" type="number" min="0" class="input mono" value="<?= e($s['estimated_duty_idr'] ?? 0) ?>"></div>
      </div>

      <div class="form-grid-4">
        <div class="field"><label class="field-label">ETA</label><input name="eta" type="date" class="input" value="<?= e($s['eta'] ?? $today) ?>"></div>
        <div class="field"><label class="field-label">Tgl Discharge</label><input name="discharge_date" type="date" class="input" value="<?= e($s['discharge_date'] ?? '') ?>"></div>
        <div class="field"><label class="field-label">Free Time (hari)</label><input name="free_time_days" type="number" min="0" class="input mono" value="<?= e($s['free_time_days'] ?? 7) ?>"></div>
        <div class="field"><label class="field-label">Tgl SPPB / NPE</label><input name="sppb_npe_date" type="date" class="input" value="<?= e($s['sppb_npe_date'] ?? '') ?>"></div>
      </div>

      <div class="form-grid-3">
        <div class="field"><label class="field-label">Nopen</label><input name="nopen" class="input mono" value="<?= e($s['nopen'] ?? '') ?>"></div>
        <div class="field"><label class="field-label">Tgl Nopen</label><input name="nopen_date" type="date" class="input" value="<?= e($s['nopen_date'] ?? '') ?>"></div>
        <div class="field"><label class="field-label">Kode Billing DJBC</label><input name="billing_code" class="input mono" value="<?= e($s['billing_code'] ?? '') ?>"></div>
      </div>

      <div class="row-between" style="flex-wrap:wrap">
        <label style="display:flex;align-items:center;gap:8px;font-size:.83rem;cursor:pointer">
          <input type="checkbox" name="billing_paid" value="1" class="check-box" style="margin-top:0" <?= !empty($s['billing_paid']) ? 'checked' : '' ?>>
          Billing sudah dibayar / NTPN terbit
        </label>
        <?php if (!$isEdit): ?>
          <div style="display:flex;align-items:center;gap:8px">
            <label class="text-xs text-muted" for="shp-tpl">Template Checklist:</label>
            <select id="shp-tpl" name="template_id" class="select select-sm" style="width:auto">
              <?php foreach (Constants::CHECKLIST_TEMPLATES as $tid => $tpl): ?>
                <option value="<?= e($tid) ?>"><?= e($tpl['name']) ?></option>
              <?php endforeach; ?>
            </select>
          </div>
        <?php endif; ?>
      </div>

      <div class="field">
        <label class="field-label">Catatan / Kendala</label>
        <textarea name="notes" class="textarea"><?= e($s['notes'] ?? '') ?></textarea>
      </div>
    </div>

    <div class="modal-footer">
      <a href="<?= e(page_url($page, $isEdit ? ($page === 'projects' ? ['selected' => $s['id']] : ['detail' => $s['id']]) : [])) ?>" class="btn btn-secondary" style="text-decoration:none">Batal</a>
      <button id="btn-save-shipment" type="submit" class="btn btn-primary"><?= $isEdit ? 'Simpan Perubahan' : 'Simpan Shipment' ?></button>
    </div>
  </form>
</div>

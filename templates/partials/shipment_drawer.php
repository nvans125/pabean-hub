<?php

declare(strict_types=1);

use PabeanHub\Domain\Constants;
use PabeanHub\Domain\Format;
use PabeanHub\Domain\WhatsApp;

$ds = $detailShipment;
$checklist = $ds['checklist'] ?? [];
$prog = Format::checklistProgress($checklist);
$currentIdx = array_search($ds['status'], Constants::STATUS_ORDER, true);
$currentIdx = $currentIdx === false ? 0 : (int) $currentIdx;
$waStatusText = WhatsApp::shipmentUpdate($ds);
$waMissingText = WhatsApp::missingDocs($ds, $checklist);
?>
<div class="overlay overlay-drawer" role="dialog" aria-modal="true" aria-label="Detail <?= e($ds['doc_type']) ?>">
  <div class="drawer">
    <div class="modal-header">
      <div style="min-width:0">
        <div class="row-gap" style="margin-bottom:4px">
          <?php if (!empty($ds['project_code'])): ?><span class="badge badge-slate mono"><?= e($ds['project_code']) ?></span><?php endif; ?>
          <span class="badge badge-teal"><?= e($ds['doc_type']) ?></span>
          <?= lane_badge($ds['lane']) ?>
          <?= free_time_badge($ds) ?>
        </div>
        <h2 class="surface-title" style="font-size:1.1rem"><?= e(($ds['project_name'] ?? '') !== '' ? $ds['project_name'] : $ds['importer_name']) ?></h2>
        <p class="text-xs text-muted truncate"><?= e($ds['importer_name']) ?> • <?= e($ds['commodity']) ?></p>
      </div>
      <div class="row-gap" style="flex-shrink:0">
        <a href="<?= e(page_url('projects', ['selected' => $ds['id']])) ?>" class="btn btn-secondary btn-sm" style="text-decoration:none">Buka Project</a>
        <a href="<?= e(page_url($page)) ?>" class="btn btn-ghost btn-icon" style="text-decoration:none" aria-label="Tutup detail">✕</a>
      </div>
    </div>

    <div class="modal-body stack-lg">
      <!-- CEISA Stepper -->
      <div>
        <div class="row-between" style="margin-bottom:10px">
          <span class="text-xs font-semibold text-secondary">ALUR STATUS KEPABEANAN</span>
          <span class="text-xs text-muted">Klik tahap untuk memperbarui</span>
        </div>
        <div class="stepper">
          <?php foreach (Constants::STATUS_ORDER as $idx => $st): ?>
            <?php $completed = $idx < $currentIdx; $current = $idx === $currentIdx; ?>
            <form method="post" action="/" style="flex:1;min-width:66px;display:flex">
              <?= csrf_field() ?>
              <input type="hidden" name="action" value="quick_update_shipment">
              <input type="hidden" name="return_page" value="<?= e($page) ?>">
              <input type="hidden" name="id" value="<?= e($ds['id']) ?>">
              <input type="hidden" name="status" value="<?= e($st) ?>">
              <input type="hidden" name="lane" value="<?= e($ds['lane']) ?>">
              <?php if (!empty($ds['billing_paid'])): ?><input type="hidden" name="billing_paid" value="1"><?php endif; ?>
              <button type="submit" class="step-node <?= $completed ? 'completed' : '' ?> <?= $current ? 'current' : '' ?>" style="width:100%">
                <span class="step-circle"><?= $completed ? '✓' : ($idx + 1) ?></span>
                <span class="step-label"><?= e(Constants::STATUS_LABELS[$st]) ?></span>
              </button>
            </form>
          <?php endforeach; ?>
        </div>
      </div>

      <!-- Quick lane & billing update -->
      <form method="post" action="/" class="surface surface-pad" style="background:var(--bg-subtle);padding:14px 16px">
        <?= csrf_field() ?>
        <input type="hidden" name="action" value="quick_update_shipment">
        <input type="hidden" name="return_page" value="<?= e($page) ?>">
        <input type="hidden" name="id" value="<?= e($ds['id']) ?>">
        <input type="hidden" name="status" value="<?= e($ds['status']) ?>">
        <div class="form-grid-3">
          <div class="field">
            <label class="field-label" for="drawer-lane">Penetapan Jalur</label>
            <select id="drawer-lane" name="lane" class="select select-sm">
              <?php foreach (Constants::LANE_LABELS as $lk => $lv): ?>
                <option value="<?= e($lk) ?>" <?= $ds['lane'] === $lk ? 'selected' : '' ?>><?= e($lv) ?></option>
              <?php endforeach; ?>
            </select>
          </div>
          <label style="display:flex;align-items:center;gap:7px;font-size:.8rem;height:31px;cursor:pointer">
            <input type="checkbox" name="billing_paid" value="1" class="check-box" style="margin-top:0" <?= !empty($ds['billing_paid']) ? 'checked' : '' ?>>
            Billing Lunas
          </label>
          <button type="submit" class="btn btn-teal btn-sm">Simpan Status</button>
        </div>
      </form>

      <!-- Identifiers -->
      <div class="surface" style="background:var(--bg-subtle)">
        <div class="surface-body stack-sm" style="padding:14px 16px">
          <div class="summary-row" style="padding:5px 0">
            <span class="text-muted text-xs">No. Aju (CEISA)</span>
            <button type="button" class="btn btn-ghost btn-sm mono" style="height:24px;padding:0 6px;font-size:.75rem" data-copy-text="<?= e($ds['no_aju']) ?>" data-copy-msg="No. Aju disalin ke clipboard.">
              <?= e($ds['no_aju'] ?: '—') ?>
            </button>
          </div>
          <div class="summary-row" style="padding:5px 0"><span class="text-muted text-xs">Nopen / Tanggal</span><span class="mono text-xs font-semibold"><?= e($ds['nopen'] ?: '—') ?> <?= $ds['nopen_date'] ? '• ' . e(Format::dateId($ds['nopen_date'])) : '' ?></span></div>
          <div class="summary-row" style="padding:5px 0"><span class="text-muted text-xs">B/L atau AWB</span><span class="mono text-xs font-semibold"><?= e($ds['bl_awb'] ?: '—') ?> (<?= e(Format::dateId($ds['bl_date'])) ?>)</span></div>
          <div class="summary-row" style="padding:5px 0"><span class="text-muted text-xs">Kontainer &amp; Vessel</span><span class="mono text-xs font-semibold"><?= e($ds['container_no'] ?: '—') ?> • <?= e($ds['container_size']) ?></span></div>
          <div class="summary-row" style="padding:5px 0"><span class="text-muted text-xs">Rute &amp; Incoterm</span><span class="text-xs font-semibold"><?= e($ds['pol']) ?> → <?= e($ds['pod']) ?> (<?= e($ds['incoterm']) ?>)</span></div>
          <div class="summary-row" style="padding:5px 0"><span class="text-muted text-xs">HS Code Utama</span><span class="mono text-xs font-semibold"><?= e($ds['hs_code'] ?: '—') ?></span></div>
          <div class="summary-row" style="padding:5px 0"><span class="text-muted text-xs">Nilai CIF</span><span class="mono text-xs font-semibold"><?= e(Format::fx((float) $ds['cif_value'], $ds['currency'])) ?></span></div>
          <div class="summary-row" style="padding:5px 0"><span class="text-muted text-xs">Est. Pungutan &amp; Billing</span><span class="mono text-xs font-semibold"><?= $ds['estimated_duty_idr'] > 0 ? e(Format::idr((int) $ds['estimated_duty_idr'])) : '—' ?><?= $ds['billing_code'] ? ' (' . e($ds['billing_code']) . ')' : '' ?></span></div>
          <div class="summary-row" style="padding:5px 0"><span class="text-muted text-xs">ETA / Discharge / SPPB</span><span class="text-xs font-semibold"><?= e(Format::dateId($ds['eta'])) ?> / <?= e(Format::dateId($ds['discharge_date'])) ?> / <?= e(Format::dateId($ds['sppb_npe_date'])) ?></span></div>
          <div class="summary-row" style="padding:5px 0"><span class="text-muted text-xs">PIC / Counterparty</span><span class="text-xs font-semibold"><?= e($ds['pic'] ?: '—') ?> • <?= e($ds['counterparty_name'] ?: '—') ?></span></div>
        </div>
      </div>

      <?php if ($ds['notes'] !== ''): ?>
        <div class="notice notice-amber">
          <div>
            <div class="font-semibold text-xs" style="margin-bottom:2px">Catatan Operasional</div>
            <p class="text-xs"><?= e($ds['notes']) ?></p>
          </div>
        </div>
      <?php endif; ?>

      <!-- Checklist -->
      <div>
        <div class="row-between" style="margin-bottom:8px">
          <div>
            <h3 class="surface-title" style="font-size:.88rem">Checklist Dokumen (<?= $prog['done'] ?>/<?= $prog['total'] ?>)</h3>
            <p class="text-xs text-muted"><?= $prog['missing_required'] > 0 ? $prog['missing_required'] . ' dokumen wajib belum terpenuhi' : 'Semua dokumen wajib sudah lengkap' ?></p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" data-copy-text="<?= e($waMissingText) ?>" data-copy-msg="Pesan request kekurangan dokumen siap ditempel ke WhatsApp.">
            Minta Dok (WA)
          </button>
        </div>
        <div class="progress-track" style="margin-bottom:10px">
          <div class="progress-fill <?= $prog['pct'] === 100 ? 'green' : '' ?>" style="width:<?= $prog['pct'] ?>%"></div>
        </div>

        <div class="surface">
          <?php foreach ($checklist as $chk): ?>
            <div class="check-row" style="align-items:center">
              <form method="post" action="/" style="display:flex;align-items:center;gap:10px;flex:1">
                <?= csrf_field() ?>
                <input type="hidden" name="action" value="toggle_checklist">
                <input type="hidden" name="return_page" value="<?= e($page) ?>">
                <input type="hidden" name="detail_id" value="<?= e($ds['id']) ?>">
                <input type="hidden" name="item_id" value="<?= e($chk['id']) ?>">
                <button type="submit" class="btn btn-ghost btn-sm" style="width:24px;height:24px;padding:0;border:1px solid var(--border-strong);border-radius:4px;<?= !empty($chk['checked']) ? 'background:var(--teal-600);color:#fff;border-color:var(--teal-600)' : '' ?>" aria-label="Toggle <?= e($chk['label']) ?>">
                  <?= !empty($chk['checked']) ? '✓' : '' ?>
                </button>
                <span style="flex:1;font-size:.82rem;<?= !empty($chk['checked']) ? 'text-decoration:line-through;color:var(--text-muted)' : '' ?>">
                  <?= e($chk['label']) ?>
                  <?php if (!empty($chk['required']) && empty($chk['checked'])): ?>
                    <span class="badge badge-red" style="margin-left:6px;font-size:.64rem">Wajib</span>
                  <?php endif; ?>
                </span>
              </form>
            </div>
          <?php endforeach; ?>

          <form method="post" action="/" style="display:flex;gap:8px;padding:10px 12px;border-top:1px solid var(--border-subtle);background:var(--bg-subtle)">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="add_checklist_item">
            <input type="hidden" name="return_page" value="<?= e($page) ?>">
            <input type="hidden" name="shipment_id" value="<?= e($ds['id']) ?>">
            <input name="label" class="input input-sm" placeholder="Tambah dokumen khusus (mis. SKI BPOM)..." required>
            <label class="text-xs text-secondary" style="display:flex;align-items:center;gap:4px;white-space:nowrap">
              <input type="checkbox" name="required" value="1" checked> Wajib
            </label>
            <button type="submit" class="btn btn-secondary btn-sm">+</button>
          </form>
        </div>
      </div>
    </div>

    <div class="modal-footer" style="justify-content:space-between">
      <form method="post" action="/" onsubmit="return confirm('Hapus shipment ini dari database SQLite?')">
        <?= csrf_field() ?>
        <input type="hidden" name="action" value="delete_shipment">
        <input type="hidden" name="return_page" value="<?= e($page) ?>">
        <input type="hidden" name="id" value="<?= e($ds['id']) ?>">
        <button type="submit" class="btn btn-danger btn-sm">Hapus</button>
      </form>
      <div class="row-gap">
        <button type="button" class="btn btn-secondary btn-sm" data-copy-text="<?= e($waStatusText) ?>" data-copy-msg="Ringkasan status shipment disalin (siap kirim WA).">Salin Update WA</button>
        <a href="<?= e(page_url($page, ['edit' => $ds['id']])) ?>" class="btn btn-primary btn-sm" style="text-decoration:none">Edit Data</a>
      </div>
    </div>
  </div>
</div>

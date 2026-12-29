<?php

declare(strict_types=1);

use PabeanHub\Domain\Constants;
use PabeanHub\Domain\Format;
use PabeanHub\Domain\WhatsApp;

$mode = get_str($_GET, 'mode', 'shipment');
$selectedId = get_str($_GET, 'selected');
$selected = null;
foreach ($shipments as $s) {
    if ($s['id'] === $selectedId) {
        $selected = $s;
        break;
    }
}
if ($selected === null && $activeShipments !== []) {
    $selected = $activeShipments[0];
} elseif ($selected === null && $shipments !== []) {
    $selected = $shipments[0];
}
?>
<div class="stack-lg">
  <div class="page-header" style="margin-bottom:0">
    <div>
      <h1 class="page-title">Checklist Dokumen &amp; Kepatuhan Lartas</h1>
      <p class="page-subtitle">Pastikan kelengkapan PIB/PEB, syarat keabsahan SKA/FTA, dan perizinan Lartas sebelum submit ke CEISA 4.0.</p>
    </div>
    <div class="tabs">
      <a href="<?= e(page_url('checklist', ['mode' => 'shipment'])) ?>" class="tab-btn <?= $mode === 'shipment' ? 'active' : '' ?>" style="text-decoration:none">Per Shipment</a>
      <a href="<?= e(page_url('checklist', ['mode' => 'templates'])) ?>" class="tab-btn <?= $mode === 'templates' ? 'active' : '' ?>" style="text-decoration:none">Template Standar</a>
    </div>
  </div>

  <?php if ($mode === 'shipment'): ?>
    <div class="grid-overview">
      <section class="surface">
        <div class="surface-header">
          <h2 class="surface-title">Pilih Shipment</h2>
          <span class="text-xs text-muted"><?= count($shipments) ?> dok</span>
        </div>
        <?php foreach ($shipments as $s): ?>
          <?php $prog = Format::checklistProgress($s['checklist'] ?? []); $isSel = $selected && $selected['id'] === $s['id']; ?>
          <a href="<?= e(page_url('checklist', ['selected' => $s['id']])) ?>" class="watch-item" style="text-decoration:none;color:inherit;<?= $isSel ? 'background:var(--teal-50)' : '' ?>">
            <div style="min-width:0;flex:1">
              <div class="font-semibold text-sm truncate"><?= e($s['importer_name']) ?></div>
              <div class="text-xs text-muted truncate"><?= e($s['doc_type']) ?> • <?= e($s['container_no'] ?: $s['bl_awb']) ?></div>
              <div class="progress-track" style="margin-top:6px;height:5px">
                <div class="progress-fill <?= $prog['pct'] === 100 ? 'green' : '' ?>" style="width:<?= $prog['pct'] ?>%"></div>
              </div>
            </div>
            <span class="badge mono <?= $prog['pct'] === 100 ? 'badge-green' : 'badge-amber' ?>"><?= $prog['done'] ?>/<?= $prog['total'] ?></span>
          </a>
        <?php endforeach; ?>
      </section>

      <?php if ($selected !== null): ?>
        <?php $waMsg = WhatsApp::missingDocs($selected, $selected['checklist'] ?? []); ?>
        <section class="surface">
          <div class="surface-header" style="flex-wrap:wrap">
            <div style="min-width:0">
              <div class="row-gap" style="gap:6px;margin-bottom:4px">
                <span class="badge badge-teal"><?= e($selected['doc_type']) ?></span>
                <?= lane_badge($selected['lane']) ?>
                <?= status_badge($selected['status']) ?>
              </div>
              <h2 class="surface-title" style="font-size:1.02rem"><?= e($selected['importer_name']) ?> — <?= e($selected['commodity']) ?></h2>
            </div>
            <button type="button" class="btn btn-teal btn-sm" data-copy-text="<?= e($waMsg) ?>" data-copy-msg="Pesan request kekurangan dokumen disalin (siap kirim WA).">Copy Kekurangan (WA)</button>
          </div>
          <?php foreach ($selected['checklist'] ?? [] as $chk): ?>
            <div class="check-row" style="align-items:center">
              <form method="post" action="/" style="display:flex;align-items:center;gap:10px;flex:1">
                <?= csrf_field() ?>
                <input type="hidden" name="action" value="toggle_checklist">
                <input type="hidden" name="return_page" value="checklist">
                <input type="hidden" name="detail_id" value="<?= e($selected['id']) ?>">
                <input type="hidden" name="item_id" value="<?= e($chk['id']) ?>">
                <button type="submit" class="btn btn-ghost btn-sm" style="width:24px;height:24px;padding:0;border:1px solid var(--border-strong);border-radius:4px;<?= !empty($chk['checked']) ? 'background:var(--teal-600);color:#fff;border-color:var(--teal-600)' : '' ?>">
                  <?= !empty($chk['checked']) ? '✓' : '' ?>
                </button>
                <div style="flex:1">
                  <div class="text-sm font-medium" style="<?= !empty($chk['checked']) ? 'text-decoration:line-through;color:var(--text-muted)' : '' ?>"><?= e($chk['label']) ?></div>
                  <div class="row-gap" style="gap:6px;margin-top:3px">
                    <span class="badge badge-slate" style="font-size:.64rem;padding:1px 6px"><?= e(str_replace('_', ' ', $chk['category'])) ?></span>
                    <?php if (!empty($chk['required'])): ?><span class="text-xs text-muted">Wajib</span><?php endif; ?>
                  </div>
                </div>
              </form>
            </div>
          <?php endforeach; ?>
        </section>
      <?php endif; ?>
    </div>
  <?php else: ?>
    <div class="grid-2">
      <?php foreach (Constants::CHECKLIST_TEMPLATES as $tpl): ?>
        <?php
        $lines = ['*CHECKLIST: ' . $tpl['name'] . '*'];
        foreach ($tpl['items'] as $idx => $it) {
            $lines[] = ($idx + 1) . '. [ ] ' . $it['label'] . ($it['required'] ? ' (Wajib)' : '');
        }
        $copyTxt = implode("\n", $lines);
        ?>
        <section class="surface">
          <div class="surface-header">
            <div>
              <div class="row-gap" style="gap:6px;margin-bottom:4px">
                <span class="badge <?= $tpl['direction'] === 'import' ? 'badge-teal' : 'badge-blue' ?>"><?= $tpl['direction'] === 'import' ? 'IMPOR' : 'EKSPOR' ?></span>
                <span class="text-xs text-muted"><?= count($tpl['items']) ?> item</span>
              </div>
              <h2 class="surface-title"><?= e($tpl['name']) ?></h2>
              <p class="text-xs text-muted" style="margin-top:2px"><?= e($tpl['description']) ?></p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" data-copy-text="<?= e($copyTxt) ?>" data-copy-msg="Template checklist disalin.">Salin</button>
          </div>
          <?php foreach ($tpl['items'] as $idx => $it): ?>
            <div class="check-row" style="padding:9px 18px">
              <span class="mono text-xs text-muted" style="width:20px"><?= $idx + 1 ?>.</span>
              <span class="text-sm" style="flex:1"><?= e($it['label']) ?></span>
              <?php if ($it['required']): ?><span class="badge badge-slate" style="font-size:.64rem">Wajib</span><?php endif; ?>
            </div>
          <?php endforeach; ?>
        </section>
      <?php endforeach; ?>
    </div>
  <?php endif; ?>
</div>

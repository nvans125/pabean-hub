<?php

declare(strict_types=1);

use PabeanHub\Domain\Constants;
use PabeanHub\Domain\Format;

$tab = get_str($_GET, 'tab', 'all');
$q = get_str($_GET, 'q');
$laneFilter = get_str($_GET, 'lane', 'ALL');

$filtered = array_values(array_filter($shipments, static function (array $s) use ($tab, $q, $laneFilter): bool {
    if ($tab === 'import' && $s['direction'] !== 'import') {
        return false;
    }
    if ($tab === 'export' && $s['direction'] !== 'export') {
        return false;
    }
    if ($tab === 'critical') {
        $ft = Format::freeTimeStatus($s);
        $isCrit = $s['lane'] === 'MERAH'
            || in_array($ft['urgency'], ['CRITICAL', 'OVERDUE'], true)
            || (!empty($s['billing_code']) && empty($s['billing_paid']));
        if (!$isCrit || $s['status'] === 'DONE') {
            return false;
        }
    }
    if ($laneFilter !== 'ALL' && $s['lane'] !== $laneFilter) {
        return false;
    }
    if ($q !== '') {
        $hay = strtolower(implode(' ', [
            $s['project_name'] ?? '', $s['project_code'] ?? '',
            $s['no_aju'], $s['nopen'], $s['bl_awb'], $s['container_no'],
            $s['importer_name'], $s['counterparty_name'], $s['commodity'],
            $s['hs_code'], $s['pol'], $s['pod'], $s['pic'],
        ]));
        if (!str_contains($hay, strtolower($q))) {
            return false;
        }
    }
    return true;
}));
?>
<div class="stack-lg">
  <div class="page-header" style="margin-bottom:0">
    <div>
      <h1 class="page-title">Shipment &amp; Tracking PIB / PEB</h1>
      <p class="page-subtitle">Kelola seluruh dokumen BC 2.0, BC 2.3, BC 1.6, dan PEB 3.0 lengkap dengan progres checklist dan kode billing.</p>
    </div>
    <div class="page-actions">
      <a href="/?export=shipments_csv" class="btn btn-secondary" style="text-decoration:none">↓ Ekspor CSV</a>
      <a id="btn-shipments-new" href="<?= e(page_url('shipments', ['new_shipment' => 1])) ?>" class="btn btn-primary" style="text-decoration:none">+ Tambah Shipment</a>
    </div>
  </div>

  <section class="surface">
    <div class="toolbar">
      <div class="tabs" role="tablist">
        <?php foreach (['all' => 'Semua (' . count($shipments) . ')', 'import' => 'Impor', 'export' => 'Ekspor', 'critical' => 'Perlu Perhatian'] as $tk => $tl): ?>
          <a href="<?= e(page_url('shipments', ['tab' => $tk, 'q' => $q, 'lane' => $laneFilter])) ?>" class="tab-btn <?= $tab === $tk ? 'active' : '' ?>" style="text-decoration:none"><?= e($tl) ?></a>
        <?php endforeach; ?>
      </div>

      <form method="get" action="/" class="row-gap" style="flex:1;justify-content:flex-end">
        <input type="hidden" name="page" value="shipments">
        <input type="hidden" name="tab" value="<?= e($tab) ?>">
        <div class="toolbar-search">
          <span class="toolbar-search-icon" aria-hidden="true">⌕</span>
          <input id="shipments-search-input" name="q" class="input input-sm" placeholder="Cari Project, No. Aju, B/L, Kontainer..." value="<?= e($q) ?>">
        </div>
        <select name="lane" class="select select-sm" style="width:auto;min-width:140px" onchange="this.form.submit()">
          <option value="ALL">Semua Jalur</option>
          <?php foreach (Constants::LANE_LABELS as $lk => $lv): ?>
            <option value="<?= e($lk) ?>" <?= $laneFilter === $lk ? 'selected' : '' ?>><?= e($lv) ?></option>
          <?php endforeach; ?>
        </select>
        <button type="submit" class="btn btn-secondary btn-sm">Cari</button>
      </form>
    </div>

    <div class="table-wrap">
      <table class="table">
        <thead>
          <tr>
            <th>Project / Importir</th>
            <th>Kontainer &amp; B/L</th>
            <th>Rute</th>
            <th class="num">CIF / Pungutan</th>
            <th>Dok</th>
            <th>Jalur &amp; Status</th>
            <th class="num">Free Time</th>
          </tr>
        </thead>
        <tbody>
          <?php if ($filtered === []): ?>
            <tr><td colSpan="7"><div class="empty-state"><p class="text-sm">Tidak ada shipment yang cocok dengan filter.</p></div></td></tr>
          <?php else: ?>
            <?php foreach ($filtered as $s): ?>
              <?php
              $prog = Format::checklistProgress($s['checklist'] ?? []);
              $polShort = trim(explode(',', (string) $s['pol'])[0]);
              $podShort = trim(explode(',', (string) $s['pod'])[0]);
              ?>
              <tr class="clickable-row" data-href="<?= e(page_url('shipments', ['tab' => $tab, 'q' => $q, 'lane' => $laneFilter, 'detail' => $s['id']])) ?>">
                <td style="max-width:235px">
                  <div style="display:flex;align-items:center;gap:6px;margin-bottom:2px;min-width:0">
                    <span class="badge badge-slate" style="font-size:.65rem;padding:1px 6px;flex-shrink:0"><?= e($s['doc_type']) ?></span>
                    <span class="font-semibold truncate"><?= e(($s['project_name'] ?? '') !== '' ? $s['project_name'] : $s['importer_name']) ?></span>
                  </div>
                  <div class="text-xs text-muted truncate"><?= e($s['importer_name']) ?></div>
                </td>
                <td style="white-space:nowrap">
                  <div class="mono text-xs font-semibold"><?= e($s['container_no'] ?: '—') ?> · <span class="text-muted"><?= e($s['container_size']) ?></span></div>
                  <div class="mono text-xs text-muted"><?= e($s['bl_awb'] ?: '—') ?></div>
                </td>
                <td style="white-space:nowrap">
                  <div class="text-xs font-medium"><?= e($polShort) ?></div>
                  <div class="text-xs text-muted">→ <?= e($podShort) ?></div>
                </td>
                <td class="num" style="white-space:nowrap">
                  <div class="mono text-xs font-semibold"><?= e(Format::fx((float) $s['cif_value'], $s['currency'])) ?></div>
                  <div class="mono text-xs text-muted">
                    <?= $s['estimated_duty_idr'] > 0 ? e(Format::idrCompact((int) $s['estimated_duty_idr'])) . (!empty($s['billing_paid']) ? ' ✓' : ' (blm)') : 'Ekspor' ?>
                  </div>
                </td>
                <td style="white-space:nowrap">
                  <span class="badge mono <?= $prog['pct'] === 100 ? 'badge-green' : ($prog['missing_required'] > 0 ? 'badge-amber' : 'badge-slate') ?>">
                    <?= $prog['done'] ?>/<?= $prog['total'] ?>
                  </span>
                </td>
                <td style="white-space:nowrap">
                  <div class="stack-sm" style="gap:4px;align-items:flex-start">
                    <?= lane_badge($s['lane']) ?>
                    <?= status_badge($s['status']) ?>
                  </div>
                </td>
                <td class="num" style="white-space:nowrap"><?= free_time_badge($s) ?></td>
              </tr>
            <?php endforeach; ?>
          <?php endif; ?>
        </tbody>
      </table>
    </div>
  </section>
</div>

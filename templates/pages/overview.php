<?php

declare(strict_types=1);

use PabeanHub\Domain\Format;

$activeImports = array_values(array_filter($activeShipments, static fn (array $s): bool => $s['direction'] === 'import'));
$activeExports = array_values(array_filter($activeShipments, static fn (array $s): bool => $s['direction'] === 'export'));

$unpaidBillingTotal = 0;
$unpaidCount = 0;
foreach ($activeImports as $s) {
    if (empty($s['billing_paid'])) {
        $unpaidBillingTotal += (int) $s['estimated_duty_idr'];
        if (!empty($s['billing_code'])) {
            $unpaidCount++;
        }
    }
}

$redLaneCount = count(array_filter($activeShipments, static fn (array $s): bool => $s['lane'] === 'MERAH'));
$incompleteDocsCount = count(array_filter(
    $activeShipments,
    static fn (array $s): bool => Format::checklistProgress($s['checklist'] ?? [])['missing_required'] > 0
));

$freeTimeWatch = [];
foreach ($activeImports as $s) {
    $ft = Format::freeTimeStatus($s);
    if ($ft['urgency'] !== 'NONE') {
        $freeTimeWatch[] = ['shipment' => $s, 'ft' => $ft];
    }
}
usort($freeTimeWatch, static fn (array $a, array $b): int => $a['ft']['days_left'] <=> $b['ft']['days_left']);
$freeTimeWatch = array_slice($freeTimeWatch, 0, 5);
$criticalFreeTime = count(array_filter($freeTimeWatch, static fn (array $e): bool => in_array($e['ft']['urgency'], ['OVERDUE', 'CRITICAL'], true)));

$laneBreakdown = [
    ['HIJAU', 'Hijau', 'green'],
    ['KUNING', 'Kuning', 'amber'],
    ['MERAH', 'Merah', 'red'],
    ['MITA_AEO', 'MITA / AEO', 'blue'],
    ['BELUM', 'Belum Tetap', ''],
];
$maxLaneTotal = max(1, count($shipments));
?>
<div class="stack-lg">
  <div class="page-header" style="margin-bottom:0">
    <div>
      <h1 class="page-title">Ringkasan Operasional</h1>
      <p class="page-subtitle">Pantau status PIB/PEB aktif, batas free time demurrage, dan kewajiban billing kepabeanan.</p>
    </div>
    <div class="page-actions">
      <a href="<?= e(page_url('calculator')) ?>" class="btn btn-secondary" style="text-decoration:none">Hitung Bea Masuk</a>
      <a id="btn-overview-new-shipment" href="<?= e(page_url('projects')) ?>" class="btn btn-primary" style="text-decoration:none">Tracking Project →</a>
    </div>
  </div>

  <div class="grid-4">
    <div class="kpi-card">
      <div class="kpi-label">
        <span>Shipment Aktif</span>
        <span class="badge badge-teal"><?= count($activeImports) ?> Imp / <?= count($activeExports) ?> Eks</span>
      </div>
      <div class="kpi-value"><?= count($activeShipments) ?></div>
      <div class="kpi-meta">Dari total <?= count($shipments) ?> dokumen tercatat</div>
    </div>

    <div class="kpi-card">
      <div class="kpi-label"><span>Batas Free Time Kritis</span></div>
      <div class="kpi-value" style="<?= $criticalFreeTime > 0 ? 'color:var(--red-700)' : '' ?>"><?= $criticalFreeTime ?></div>
      <div class="kpi-meta">Sisa ≤ 2 hari atau lewat batas demurrage</div>
    </div>

    <div class="kpi-card">
      <div class="kpi-label"><span>Est. Pungutan Belum Lunas</span></div>
      <div class="kpi-value"><?= e(Format::idrCompact($unpaidBillingTotal)) ?></div>
      <div class="kpi-meta"><?= $unpaidCount > 0 ? "{$unpaidCount} kode billing menunggu bayar" : 'Tidak ada billing tertunda' ?></div>
    </div>

    <div class="kpi-card">
      <div class="kpi-label"><span>Perlu Tindak Lanjut</span></div>
      <div class="kpi-value"><?= ($redLaneCount + $incompleteDocsCount) > 0 ? "{$redLaneCount} Merah" : 'Aman' ?></div>
      <div class="kpi-meta"><?= $incompleteDocsCount ?> shipment masih kurang dokumen wajib</div>
    </div>
  </div>

  <div class="grid-overview">
    <section class="surface">
      <div class="surface-header">
        <h2 class="surface-title">Project &amp; Shipment Aktif</h2>
        <a href="<?= e(page_url('projects')) ?>" class="btn btn-ghost btn-sm" style="text-decoration:none">Buka Tracking Project →</a>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Project &amp; Importir</th>
              <th>Kontainer / B/L</th>
              <th>Jalur &amp; Status</th>
              <th class="num">Free Time</th>
            </tr>
          </thead>
          <tbody>
            <?php if ($activeShipments === []): ?>
              <tr><td colSpan="4"><div class="empty-state"><p class="text-sm">Belum ada shipment aktif.</p></div></td></tr>
            <?php else: ?>
              <?php foreach (array_slice($activeShipments, 0, 6) as $s): ?>
                <tr class="clickable-row" data-href="<?= e(page_url('overview', ['detail' => $s['id']])) ?>">
                  <td style="max-width:230px">
                    <div class="font-semibold truncate"><?= e(($s['project_name'] ?? '') !== '' ? $s['project_name'] : $s['importer_name']) ?></div>
                    <div class="text-xs text-muted truncate"><?= e($s['importer_name']) ?> • <?= e($s['doc_type']) ?></div>
                  </td>
                  <td style="white-space:nowrap">
                    <div class="mono text-xs font-semibold"><?= e($s['container_no'] ?: '—') ?></div>
                    <div class="mono text-xs text-muted"><?= e($s['bl_awb'] ?: '—') ?></div>
                  </td>
                  <td>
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

    <div class="stack-md">
      <section class="surface">
        <div class="surface-header">
          <h2 class="surface-title">Pengawasan Free Time</h2>
          <span class="text-xs text-muted"><?= count($freeTimeWatch) ?> impor</span>
        </div>
        <?php if ($freeTimeWatch === []): ?>
          <div class="empty-state" style="padding:24px 18px"><p class="text-sm">Tidak ada hitungan free time aktif.</p></div>
        <?php else: ?>
          <?php foreach ($freeTimeWatch as $entry): ?>
            <?php $ws = $entry['shipment']; $ft = $entry['ft']; ?>
            <div class="watch-item" data-href="<?= e(page_url('overview', ['detail' => $ws['id']])) ?>">
              <div style="min-width:0">
                <div class="font-semibold text-sm truncate"><?= e($ws['importer_name']) ?></div>
                <div class="text-xs text-muted mono"><?= e($ws['container_no']) ?></div>
                <div class="text-xs text-muted">Batas <?= e(Format::dateId($ft['deadline_date'])) ?></div>
              </div>
              <?= free_time_badge($ws) ?>
            </div>
          <?php endforeach; ?>
        <?php endif; ?>
      </section>

      <section class="surface surface-pad stack-sm">
        <div class="row-between">
          <h2 class="surface-title">Distribusi Jalur</h2>
          <span class="text-xs text-muted"><?= count($shipments) ?> dok</span>
        </div>
        <div class="stack-sm" style="margin-top:4px">
          <?php foreach ($laneBreakdown as [$lKey, $lLabel, $tone]): ?>
            <?php
            $cnt = count(array_filter($shipments, static fn (array $s): bool => $s['lane'] === $lKey));
            $pct = (int) round(($cnt / $maxLaneTotal) * 100);
            ?>
            <div>
              <div class="row-between text-xs" style="margin-bottom:4px">
                <span class="font-medium text-secondary"><?= e($lLabel) ?></span>
                <span class="mono text-muted"><?= $cnt ?> (<?= $pct ?>%)</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill <?= e($tone) ?>" style="width:<?= $pct ?>%;<?= $lKey === 'BELUM' ? 'background:var(--border-strong)' : '' ?>"></div>
              </div>
            </div>
          <?php endforeach; ?>
        </div>
        <div class="divider-line" style="margin:10px 0 6px"></div>
        <a href="<?= e(page_url('checklist')) ?>" class="btn btn-secondary btn-sm" style="width:100%;text-decoration:none">
          Cek Kelengkapan (<?= $incompleteDocsCount ?> kurang dok)
        </a>
      </section>
    </div>
  </div>
</div>

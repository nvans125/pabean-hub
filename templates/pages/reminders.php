<?php

declare(strict_types=1);

$coFilter = strtoupper((string) ($_GET['company'] ?? ''));
$filterList = static function (array $items) use ($coFilter): array {
    if ($coFilter === '') return $items;
    return array_values(array_filter($items, static fn($r) => ($r['project']['company_code'] ?? '') === $coFilter));
};
$etaList = $filterList($reminders['eta_alerts']);
$closingList = $filterList($reminders['closing_alerts']);
$docList = $filterList($reminders['doc_incomplete']);
?>
<div class="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-3">
  <div>
    <h1 class="h4 fw-bold mb-1">Pusat Reminder Impor</h1>
    <p class="text-muted small mb-0">
      Pemantauan otomatis ETA kapal datang (<?= (int) ($settings['eta_reminder_days'] ?? 7) ?> hari), dokumen belum lengkap, dan project belum/kurang dokumen closing.
    </p>
  </div>
  <div class="d-flex gap-1">
    <?php foreach (['' => 'Semua PT', 'AA' => 'AA', 'AMA' => 'AMA', 'SIM' => 'SIM'] as $k => $lbl): ?>
      <a href="<?= e(app_url('reminders', $k ? ['company' => $k] : [])) ?>" class="btn btn-sm <?= $coFilter === $k ? 'btn-navy' : 'btn-outline-secondary' ?>">
        <?= e($lbl) ?>
      </a>
    <?php endforeach; ?>
  </div>
</div>

<div class="row g-3">
  <!-- ETA / Kapal Datang -->
  <div class="col-12">
    <div class="card-clean overflow-hidden">
      <div class="p-3 border-bottom d-flex justify-content-between align-items-center bg-info-subtle bg-opacity-25">
        <h2 class="h6 fw-bold mb-0"><i class="bi bi-ship text-primary me-2"></i>Reminder ETA / Kapal Datang</h2>
        <span class="badge text-bg-primary mono"><?= count($etaList) ?></span>
      </div>
      <?php if (empty($etaList)): ?>
        <div class="p-3 text-muted small">Tidak ada kapal yang mendekati ETA dalam rentang reminder.</div>
      <?php else: ?>
        <div class="list-group list-group-flush">
          <?php foreach ($etaList as $r): $p = $r['project']; ?>
            <a href="<?= e(app_url('projects', ['id' => $p['id']])) ?>" class="list-group-item list-group-item-action d-flex flex-wrap justify-content-between align-items-center gap-2 py-2 px-3">
              <div>
                <div class="d-flex flex-wrap align-items-center gap-1 mb-1">
                  <span class="badge text-bg-<?= e($r['severity'] === 'danger' ? 'danger' : ($r['severity'] === 'warning' ? 'warning' : 'info')) ?>"><?= e($r['label']) ?></span>
                  <span class="badge text-bg-light border mono"><?= e($p['company_code']) ?></span>
                  <strong><?= e($p['project_name']) ?></strong>
                </div>
                <div class="small text-muted"><?= e($r['message']) ?> • B/L: <span class="mono"><?= e($p['bl_number'] ?: '—') ?></span></div>
              </div>
              <span class="btn btn-sm btn-outline-dark">Buka Project</span>
            </a>
          <?php endforeach; ?>
        </div>
      <?php endif; ?>
    </div>
  </div>

  <!-- Closing Alerts -->
  <div class="col-lg-6">
    <div class="card-clean overflow-hidden h-100">
      <div class="p-3 border-bottom d-flex justify-content-between align-items-center bg-danger-subtle bg-opacity-25">
        <h2 class="h6 fw-bold mb-0"><i class="bi bi-flag-fill text-danger me-2"></i>Belum Closing / Kurang Dok. Closing</h2>
        <span class="badge text-bg-danger mono"><?= count($closingList) ?></span>
      </div>
      <?php if (empty($closingList)): ?>
        <div class="p-3 text-muted small">Semua jadwal closing aman dan tidak ada kekurangan dokumen closing.</div>
      <?php else: ?>
        <div class="list-group list-group-flush">
          <?php foreach ($closingList as $r): $p = $r['project']; ?>
            <a href="<?= e(app_url('projects', ['id' => $p['id']])) ?>" class="list-group-item list-group-item-action py-2 px-3">
              <div class="d-flex align-items-center gap-1 mb-1">
                <span class="badge text-bg-<?= $r['severity'] === 'danger' ? 'danger' : 'warning' ?>"><?= e($r['kind'] === 'CLOSED_INCOMPLETE' ? 'CLOSING KURANG DOK' : 'CLOSING') ?></span>
                <span class="badge text-bg-light border mono"><?= e($p['company_code']) ?></span>
                <strong class="small"><?= e($p['project_name']) ?></strong>
              </div>
              <div class="small text-muted"><?= e($r['message']) ?></div>
            </a>
          <?php endforeach; ?>
        </div>
      <?php endif; ?>
    </div>
  </div>

  <!-- Incomplete Documents -->
  <div class="col-lg-6">
    <div class="card-clean overflow-hidden h-100">
      <div class="p-3 border-bottom d-flex justify-content-between align-items-center bg-warning-subtle bg-opacity-25">
        <h2 class="h6 fw-bold mb-0"><i class="bi bi-file-earmark-excel-fill text-warning me-2"></i>Dokumen Belum Lengkap</h2>
        <span class="badge text-bg-warning mono"><?= count($docList) ?></span>
      </div>
      <?php if (empty($docList)): ?>
        <div class="p-3 text-muted small">Seluruh dokumen wajib pada project aktif sudah lengkap!</div>
      <?php else: ?>
        <div class="list-group list-group-flush">
          <?php foreach ($docList as $r): $p = $r['project']; ?>
            <a href="<?= e(app_url('projects', ['id' => $p['id']])) ?>" class="list-group-item list-group-item-action py-2 px-3">
              <div class="d-flex justify-content-between align-items-center mb-1">
                <div class="d-flex align-items-center gap-1">
                  <span class="badge text-bg-light border mono"><?= e($p['company_code']) ?></span>
                  <strong class="small"><?= e($p['project_name']) ?></strong>
                </div>
                <span class="badge mono text-bg-warning"><?= $r['progress']['done'] ?>/<?= $r['progress']['total'] ?></span>
              </div>
              <div class="small text-muted"><?= e($r['message']) ?></div>
            </a>
          <?php endforeach; ?>
        </div>
      <?php endif; ?>
    </div>
  </div>
</div>

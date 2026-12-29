<?php

declare(strict_types=1);

use PabeanHub\Domain\CompanyRules;
use PabeanHub\Domain\Format;

$activeProjects = array_filter($projects, static fn(array $p): bool => ($p['stage'] ?? '') !== 'CLOSING');
$closedProjects = array_filter($projects, static fn(array $p): bool => ($p['stage'] ?? '') === 'CLOSING');
$featuredRates = array_values(array_filter(
    $exchangeRates,
    static fn(array $r): bool => in_array($r['currency_code'], ['USD', 'EUR', 'CNY', 'SGD', 'JPY', 'KRW'], true)
));
?>
<div class="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-4">
  <div>
    <h1 class="h4 fw-bold mb-1">Ringkasan Operasional Impor</h1>
    <p class="text-muted small mb-0">
      Pantau project impor 3 perusahaan, reminder dokumen &amp; ETA kapal, serta Kurs Pajak Kemenkeu terkini.
    </p>
  </div>
  <div class="d-flex gap-2">
    <form method="post" action="/">
      <?= csrf_field() ?>
      <input type="hidden" name="action" value="sync_kurs">
      <input type="hidden" name="return_to" value="<?= e(app_url('overview')) ?>">
      <button type="submit" class="btn btn-sm btn-outline-secondary">
        <i class="bi bi-arrow-clockwise me-1"></i>Update Kurs Pajak
      </button>
    </form>
    <a href="<?= e(app_url('reminders')) ?>" class="btn btn-sm btn-outline-danger">
      <i class="bi bi-bell me-1"></i>Reminder (<?= $reminders['total_count'] ?>)
    </a>
  </div>
</div>

<!-- 3 Company Cards -->
<div class="row g-3 mb-4">
  <?php foreach ($companies as $c):
    $cCode = $c['code'];
    $cProjects = array_filter($projects, static fn(array $p): bool => $p['company_code'] === $cCode);
    $cActive = array_filter($cProjects, static fn(array $p): bool => $p['stage'] !== 'CLOSING');
    $cClosed = count($cProjects) - count($cActive);
    $cMissing = count(array_filter(
        $cActive,
        static fn(array $p): bool => Format::docProgress($p['documents'] ?? [])['missing_required'] > 0
    ));
  ?>
    <div class="col-md-4">
      <div class="card-clean company-card p-3 h-100 d-flex flex-column" style="border-top-color: <?= e($c['accent_color']) ?>;">
        <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
          <div>
            <span class="badge text-bg-light border mono mb-1"><?= e($cCode) ?> • <?= e($c['default_doc_type']) ?></span>
            <h2 class="h6 fw-bold mb-0"><?= e($c['name']) ?></h2>
          </div>
          <span class="fs-4 fw-bold mono"><?= count($cActive) ?></span>
        </div>
        <p class="text-muted small mb-3 flex-grow-1"><?= e($c['description']) ?></p>
        <div class="d-flex flex-wrap gap-1 mb-3">
          <span class="badge <?= $cMissing > 0 ? 'text-bg-warning' : 'text-bg-success' ?>">
            <?= $cMissing > 0 ? "{$cMissing} kurang dok" : 'Dokumen aktif aman' ?>
          </span>
          <span class="badge text-bg-light border text-secondary"><?= $cClosed ?> closing</span>
        </div>
        <div class="d-flex gap-2">
          <a href="<?= e(app_url('projects', ['company' => $cCode])) ?>" class="btn btn-sm btn-outline-dark flex-grow-1">
            Lihat Project
          </a>
        </div>
      </div>
    </div>
  <?php endforeach; ?>
</div>

<!-- Reminder KPI Strip -->
<div class="row g-3 mb-4">
  <div class="col-6 col-xl-3">
    <div class="card-clean p-3 h-100">
      <div class="small text-muted d-flex justify-content-between">
        <span>Dokumen Belum Lengkap</span>
        <i class="bi bi-file-earmark-excel text-warning"></i>
      </div>
      <div class="fs-3 fw-bold mono <?= count($reminders['doc_incomplete']) > 0 ? 'text-warning' : '' ?>">
        <?= count($reminders['doc_incomplete']) ?>
      </div>
      <div class="small text-muted">Project aktif kurang dok. wajib</div>
    </div>
  </div>
  <div class="col-6 col-xl-3">
    <div class="card-clean p-3 h-100">
      <div class="small text-muted d-flex justify-content-between">
        <span>Reminder Closing</span>
        <i class="bi bi-flag text-danger"></i>
      </div>
      <div class="fs-3 fw-bold mono <?= count($reminders['closing_alerts']) > 0 ? 'text-danger' : '' ?>">
        <?= count($reminders['closing_alerts']) ?>
      </div>
      <div class="small text-muted">Belum closing / kurang dok. closing</div>
    </div>
  </div>
  <div class="col-6 col-xl-3">
    <div class="card-clean p-3 h-100">
      <div class="small text-muted d-flex justify-content-between">
        <span>ETA / Kapal Datang</span>
        <i class="bi bi-ship text-info"></i>
      </div>
      <div class="fs-3 fw-bold mono text-primary"><?= count($reminders['eta_alerts']) ?></div>
      <div class="small text-muted">Dalam <?= (int) ($settings['eta_reminder_days'] ?? 7) ?> hari ke depan</div>
    </div>
  </div>
  <div class="col-6 col-xl-3">
    <div class="card-clean p-3 h-100">
      <div class="small text-muted d-flex justify-content-between">
        <span>Total Project</span>
        <i class="bi bi-check2-circle text-success"></i>
      </div>
      <div class="fs-3 fw-bold mono"><?= count($projects) ?></div>
      <div class="small text-muted"><?= count($activeProjects) ?> aktif • <?= count($closedProjects) ?> closing</div>
    </div>
  </div>
</div>

<div class="row g-3">
  <!-- Left: Reminders & Active Projects -->
  <div class="col-lg-8">
    <div class="card-clean mb-3">
      <div class="p-3 border-bottom d-flex justify-content-between align-items-center">
        <h2 class="h6 fw-bold mb-0"><i class="bi bi-bell-fill text-danger me-2"></i>Reminder Prioritas</h2>
        <a href="<?= e(app_url('reminders')) ?>" class="small text-decoration-none">Lihat semua &rarr;</a>
      </div>
      <div class="list-group list-group-flush">
        <?php
        $combined = [];
        foreach (array_slice($reminders['eta_alerts'], 0, 3) as $r) {
            $combined[] = ['tag' => 'ETA KAPAL', 'cls' => $r['severity'] === 'danger' ? 'danger' : 'info', 'r' => $r];
        }
        foreach (array_slice($reminders['closing_alerts'], 0, 3) as $r) {
            $combined[] = ['tag' => 'CLOSING', 'cls' => $r['severity'] === 'danger' ? 'danger' : 'warning', 'r' => $r];
        }
        foreach (array_slice($reminders['doc_incomplete'], 0, 3) as $r) {
            $combined[] = ['tag' => 'DOKUMEN', 'cls' => 'warning', 'r' => $r];
        }
        ?>
        <?php if (empty($combined)): ?>
          <div class="p-4 text-center text-muted small">
            <i class="bi bi-check-circle text-success fs-4 d-block mb-1"></i>
            Tidak ada reminder aktif. Semua project aman dan lengkap!
          </div>
        <?php else: ?>
          <?php foreach ($combined as $item):
            $proj = $item['r']['project'];
          ?>
            <a href="<?= e(app_url('projects', ['id' => $proj['id']])) ?>" class="list-group-item list-group-item-action py-2 px-3 d-flex align-items-start justify-content-between gap-2">
              <div class="min-w-0">
                <div class="d-flex flex-wrap align-items-center gap-1 mb-1">
                  <span class="badge text-bg-<?= e($item['cls']) ?>"><?= e($item['tag']) ?></span>
                  <span class="badge text-bg-light border mono"><?= e($proj['company_code']) ?></span>
                  <span class="fw-semibold small text-truncate"><?= e($proj['project_name']) ?></span>
                </div>
                <div class="small text-muted"><?= e($item['r']['message']) ?></div>
              </div>
              <i class="bi bi-chevron-right text-muted mt-1"></i>
            </a>
          <?php endforeach; ?>
        <?php endif; ?>
      </div>
    </div>

    <div class="card-clean">
      <div class="p-3 border-bottom d-flex justify-content-between align-items-center">
        <h2 class="h6 fw-bold mb-0">Project Berjalan</h2>
        <a href="<?= e(app_url('projects')) ?>" class="small text-decoration-none">Kelola semua &rarr;</a>
      </div>
      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0 small">
          <thead class="table-light">
            <tr>
              <th>PT / Project</th>
              <th>Dokumen</th>
              <th>Tahap</th>
              <th>ETA Kapal</th>
              <th class="text-end">Kelengkapan</th>
            </tr>
          </thead>
          <tbody>
            <?php if (empty($activeProjects)): ?>
              <tr><td colspan="5" class="text-center text-muted py-4">Belum ada project berjalan.</td></tr>
            <?php else: ?>
              <?php foreach (array_slice($activeProjects, 0, 8) as $p):
                $prog = Format::docProgress($p['documents'] ?? []);
                $etaDays = Format::daysDiff($p['eta_date'] ?? null);
              ?>
                <tr style="cursor: pointer;" onclick="location.href='<?= e(app_url('projects', ['id' => $p['id']])) ?>'">
                  <td>
                    <div class="d-flex align-items-center gap-1">
                      <span class="badge text-bg-light border mono"><?= e($p['company_code']) ?></span>
                      <span class="fw-semibold"><?= e($p['project_name']) ?></span>
                    </div>
                    <div class="text-muted mono" style="font-size: 0.72rem;"><?= e($p['project_code']) ?> • <?= e($p['bl_number'] ?: 'Tanpa B/L') ?></div>
                  </td>
                  <td>
                    <span class="badge text-bg-info text-dark"><?= e($p['doc_type']) ?></span>
                    <?php if ((int) ($p['has_bc25'] ?? 0) === 1): ?>
                      <span class="badge text-bg-secondary">+ BC 2.5</span>
                    <?php endif; ?>
                  </td>
                  <td><?= e(CompanyRules::stageShortLabel($p['company_code'], $p['stage'])) ?></td>
                  <td class="text-nowrap">
                    <?php if (!empty($p['eta_date'])): ?>
                      <div><?= e(Format::dateId($p['eta_date'])) ?></div>
                      <?php if ($etaDays !== null && empty($p['discharge_date'])): ?>
                        <span class="badge <?= $etaDays <= 0 ? 'text-bg-danger' : ($etaDays <= 3 ? 'text-bg-warning' : 'text-bg-light border text-secondary') ?>">
                          <?= $etaDays < 0 ? 'Lewat ' . abs($etaDays) . ' hr' : ($etaDays === 0 ? 'Hari ini' : "H-{$etaDays}") ?>
                        </span>
                      <?php endif; ?>
                    <?php else: ?>
                      <span class="text-muted">—</span>
                    <?php endif; ?>
                  </td>
                  <td class="text-end text-nowrap">
                    <span class="badge mono <?= $prog['missing_required'] === 0 ? 'text-bg-success' : 'text-bg-warning' ?>">
                      <?= $prog['done'] ?>/<?= $prog['total'] ?>
                    </span>
                  </td>
                </tr>
              <?php endforeach; ?>
            <?php endif; ?>
          </tbody>
        </table>
      </div>
    </div>
  </div>

  <!-- Right: Live Kurs Pajak Widget -->
  <div class="col-lg-4">
    <div class="card-clean p-3">
      <div class="d-flex justify-content-between align-items-center mb-2">
        <h2 class="h6 fw-bold mb-0"><i class="bi bi-currency-exchange text-success me-2"></i>Kurs Pajak Saat Ini</h2>
        <a href="<?= e(app_url('rates')) ?>" class="small text-decoration-none">25 valuta</a>
      </div>
      <div class="p-2 rounded bg-light border small mb-3">
        <div class="fw-semibold"><?= e($settings['kurs_kmk'] ?: 'Kemenkeu (Kurs Pajak)') ?></div>
        <div class="text-muted" style="font-size: 0.74rem;">
          Berlaku: <?= e($settings['kurs_period'] ?: 'Klik Update Kurs') ?>
        </div>
        <div class="text-muted" style="font-size: 0.72rem;">
          Update: <?= e(!empty($settings['kurs_last_sync']) ? $settings['kurs_last_sync'] : 'Belum pernah') ?>
        </div>
      </div>

      <div class="list-group list-group-flush mb-3">
        <?php foreach ($featuredRates as $r):
          $chg = (float) ($r['change_idr'] ?? 0);
        ?>
          <div class="list-group-item px-0 py-2 d-flex justify-content-between align-items-center">
            <div>
              <span class="fw-bold mono"><?= e($r['currency_code']) ?></span>
              <?php if ((int) $r['unit'] === 100): ?>
                <span class="badge text-bg-light border" style="font-size: 0.65rem;">per 100</span>
              <?php endif; ?>
              <div class="text-muted" style="font-size: 0.72rem;">1 <?= e($r['currency_code']) ?> = Rp <?= number_format((float) $r['rate_idr'], (float) $r['rate_idr'] < 200 ? 2 : 0, ',', '.') ?></div>
            </div>
            <div class="text-end">
              <div class="fw-semibold mono">Rp <?= number_format((float) $r['rate_raw'], 2, ',', '.') ?></div>
              <?php if ($chg != 0): ?>
                <div class="mono <?= $chg > 0 ? 'text-danger' : 'text-success' ?>" style="font-size: 0.7rem;">
                  <?= $chg > 0 ? '+' : '' ?><?= number_format($chg * (int) $r['unit'], 2, ',', '.') ?>
                </div>
              <?php endif; ?>
            </div>
          </div>
        <?php endforeach; ?>
      </div>

      <form method="post" action="/">
        <?= csrf_field() ?>
        <input type="hidden" name="action" value="sync_kurs">
        <input type="hidden" name="return_to" value="<?= e(app_url('overview')) ?>">
        <button type="submit" class="btn btn-teal btn-sm w-100">
          <i class="bi bi-arrow-clockwise me-1"></i>Sinkron Kurs Pajak Kemenkeu
        </button>
      </form>
    </div>
  </div>
</div>

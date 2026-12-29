<?php

declare(strict_types=1);

use PabeanHub\Domain\CompanyRules;
use PabeanHub\Domain\Format;
use PabeanHub\Domain\WhatsApp;

$companyFilter = strtoupper((string) ($_GET['company'] ?? ''));
$statusFilter = (string) ($_GET['filter'] ?? 'all');
$q = trim(strtolower((string) ($_GET['q'] ?? '')));

$filtered = array_values(array_filter($projects, static function (array $p) use ($companyFilter, $statusFilter, $q): bool {
    if ($companyFilter !== '' && $p['company_code'] !== $companyFilter) {
        return false;
    }
    $prog = Format::docProgress($p['documents'] ?? []);
    if ($statusFilter === 'active' && $p['stage'] === 'CLOSING') return false;
    if ($statusFilter === 'missing' && ($p['stage'] === 'CLOSING' || $prog['missing_required'] === 0)) return false;
    if ($statusFilter === 'closed' && $p['stage'] !== 'CLOSING') return false;
    if ($q !== '') {
        $hay = strtolower(implode(' ', [
            $p['project_code'], $p['project_name'], $p['bl_number'], $p['container_no'],
            $p['no_aju'], $p['vessel_name'], $p['supplier_name'], $p['commodity'],
        ]));
        if (!str_contains($hay, $q)) return false;
    }
    return true;
}));

$selectedId = (int) ($_GET['id'] ?? ($filtered[0]['id'] ?? 0));
$selected = null;
foreach ($projects as $p) {
    if ((int) $p['id'] === $selectedId) {
        $selected = $p;
        break;
    }
}
if ($selected === null && !empty($filtered)) {
    $selected = $filtered[0];
}
$returnParams = array_filter([
    'company' => $companyFilter ?: null,
    'filter' => $statusFilter !== 'all' ? $statusFilter : null,
    'id' => $selected['id'] ?? null,
]);
$returnUrl = app_url('projects', $returnParams);
?>
<div class="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-3">
  <div>
    <h1 class="h4 fw-bold mb-1">
      <?= $companyFilter !== '' ? e(CompanyRules::companyName($companyFilter)) : 'Semua Project Impor' ?>
    </h1>
    <p class="text-muted small mb-0">
      Urutan kerja lengkap dari persiapan dokumen, submit BC, ETA kapal, hingga <strong>Closing / Selesai</strong>.
    </p>
  </div>
  <div class="d-flex gap-2">
    <a href="/?export=csv<?= $companyFilter ? '&company=' . urlencode($companyFilter) : '' ?>" class="btn btn-sm btn-outline-secondary">
      <i class="bi bi-download me-1"></i>Ekspor CSV
    </a>
    <button type="button" class="btn btn-sm btn-teal" data-bs-toggle="modal" data-bs-target="#modalNewProject">
      <i class="bi bi-plus-lg me-1"></i>Project Baru
    </button>
  </div>
</div>

<!-- Filter Bar -->
<div class="card-clean p-2 px-3 mb-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
  <div class="d-flex flex-wrap gap-1">
    <?php foreach (['' => 'Semua PT', 'AA' => 'AA', 'AMA' => 'AMA', 'SIM' => 'SIM'] as $code => $lbl): ?>
      <a href="<?= e(app_url('projects', array_filter(['company' => $code ?: null, 'filter' => $statusFilter !== 'all' ? $statusFilter : null]))) ?>"
         class="btn btn-sm <?= $companyFilter === $code ? 'btn-navy' : 'btn-outline-secondary' ?>">
        <?= e($lbl) ?>
      </a>
    <?php endforeach; ?>
    <span class="vr mx-1"></span>
    <?php foreach (['all' => 'Semua', 'active' => 'Aktif', 'missing' => 'Kurang Dok', 'closed' => 'Closing'] as $fk => $fl): ?>
      <a href="<?= e(app_url('projects', array_filter(['company' => $companyFilter ?: null, 'filter' => $fk !== 'all' ? $fk : null]))) ?>"
         class="btn btn-sm <?= $statusFilter === $fk ? 'btn-teal' : 'btn-light border' ?>">
        <?= e($fl) ?>
      </a>
    <?php endforeach; ?>
  </div>
  <form method="get" action="/" class="d-flex gap-1" style="min-width: 240px;">
    <input type="hidden" name="page" value="projects">
    <?php if ($companyFilter): ?><input type="hidden" name="company" value="<?= e($companyFilter) ?>"><?php endif; ?>
    <?php if ($statusFilter !== 'all'): ?><input type="hidden" name="filter" value="<?= e($statusFilter) ?>"><?php endif; ?>
    <input type="search" name="q" value="<?= e($q) ?>" class="form-control form-control-sm" placeholder="Cari project, B/L, kontainer...">
    <button class="btn btn-sm btn-outline-secondary" type="submit"><i class="bi bi-search"></i></button>
  </form>
</div>

<div class="row g-3">
  <!-- Project List -->
  <div class="col-lg-4">
    <div class="card-clean overflow-hidden">
      <div class="p-2 px-3 bg-light border-bottom d-flex justify-content-between align-items-center small fw-semibold text-muted">
        <span>Daftar Project</span>
        <span class="mono"><?= count($filtered) ?></span>
      </div>
      <?php if (empty($filtered)): ?>
        <div class="p-4 text-center text-muted small">
          Belum ada project pada filter ini.
          <div class="mt-2">
            <button type="button" class="btn btn-sm btn-teal" data-bs-toggle="modal" data-bs-target="#modalNewProject">+ Buat Project</button>
          </div>
        </div>
      <?php else: ?>
        <?php foreach ($filtered as $p):
          $prog = Format::docProgress($p['documents'] ?? []);
          $isSel = $selected && (int) $selected['id'] === (int) $p['id'];
          $isClosed = $p['stage'] === 'CLOSING';
          $etaDays = Format::daysDiff($p['eta_date'] ?? null);
        ?>
          <a href="<?= e(app_url('projects', array_filter(['company' => $companyFilter ?: null, 'filter' => $statusFilter !== 'all' ? $statusFilter : null, 'id' => $p['id']]))) ?>"
             class="project-list-item <?= $isSel ? 'active' : '' ?>">
            <div class="d-flex justify-content-between align-items-center gap-1 mb-1">
              <span class="mono small text-muted"><?= e($p['project_code']) ?> • <?= e($p['doc_type']) ?></span>
              <?php if ($isClosed && $prog['missing_required'] === 0): ?>
                <span class="badge text-bg-success">Closing</span>
              <?php elseif ($isClosed && $prog['missing_required'] > 0): ?>
                <span class="badge text-bg-danger">Closing (Kurang <?= $prog['missing_required'] ?>)</span>
              <?php else: ?>
                <span class="badge mono <?= $prog['missing_required'] === 0 ? 'text-bg-success' : 'text-bg-warning' ?>"><?= $prog['done'] ?>/<?= $prog['total'] ?></span>
              <?php endif; ?>
            </div>
            <div class="fw-semibold text-truncate"><?= e($p['project_name']) ?></div>
            <div class="small text-muted text-truncate mb-2">
              <?= e(CompanyRules::companyName($p['company_code'])) ?>
              <?php if ($p['option_code'] === 'AMA_KARANTINA'): ?> • <span class="text-success">Karantina</span><?php endif; ?>
              <?php if ($p['option_code'] === 'AMA_SKI'): ?> • <span class="text-primary">SKI</span><?php endif; ?>
            </div>
            <div class="progress mb-1" style="height: 5px;">
              <div class="progress-bar <?= $prog['missing_required'] === 0 ? 'bg-success' : 'bg-info' ?>" style="width: <?= $prog['pct'] ?>%"></div>
            </div>
            <div class="d-flex justify-content-between text-muted" style="font-size: 0.72rem;">
              <span><?= e(CompanyRules::stageShortLabel($p['company_code'], $p['stage'])) ?></span>
              <?php if (!$isClosed && !empty($p['eta_date']) && empty($p['discharge_date']) && $etaDays !== null): ?>
                <span class="<?= $etaDays <= 0 ? 'text-danger fw-semibold' : ($etaDays <= 3 ? 'text-warning fw-semibold' : '') ?>">
                  ETA: <?= $etaDays < 0 ? 'Lewat ' . abs($etaDays) . 'h' : ($etaDays === 0 ? 'Hari ini' : "H-{$etaDays}") ?>
                </span>
              <?php elseif ($isClosed && !empty($p['closed_at'])): ?>
                <span>Ditutup <?= e(Format::dateId($p['closed_at'])) ?></span>
              <?php endif; ?>
            </div>
          </a>
        <?php endforeach; ?>
      <?php endif; ?>
    </div>
  </div>

  <!-- Selected Project Detail Workspace -->
  <div class="col-lg-8">
    <?php if (!$selected): ?>
      <div class="card-clean p-5 text-center text-muted">
        <i class="bi bi-kanban fs-1 d-block mb-2 opacity-50"></i>
        Pilih project dari daftar atau buat project baru.
      </div>
    <?php else:
      $prog = Format::docProgress($selected['documents'] ?? []);
      $stageLabels = CompanyRules::stageLabels($selected['company_code']);
      $currentIdx = array_search($selected['stage'], CompanyRules::STAGE_ORDER, true);
      $isClosed = $selected['stage'] === 'CLOSING';
      $etaDays = Format::daysDiff($selected['eta_date'] ?? null);
      $mainDocs = array_values(array_filter($selected['documents'], static fn($d) => $d['doc_group'] === 'UTAMA'));
      $bc25Docs = array_values(array_filter($selected['documents'], static fn($d) => $d['doc_group'] === 'BC25'));
      $extraDocs = array_values(array_filter($selected['documents'], static fn($d) => $d['doc_group'] === 'TAMBAHAN'));
    ?>
      <div class="card-clean p-3 p-md-4">
        <!-- Header -->
        <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 pb-3 border-bottom mb-3">
          <div>
            <div class="d-flex flex-wrap align-items-center gap-1 mb-2">
              <span class="badge text-bg-dark mono"><?= e($selected['project_code']) ?></span>
              <span class="badge text-bg-light border"><?= e(CompanyRules::companyName($selected['company_code'])) ?></span>
              <span class="badge text-bg-info text-dark"><?= e($selected['doc_type']) ?></span>
              <?php if ($selected['option_code'] === 'AMA_SKI'): ?>
                <span class="badge text-bg-primary">Opsi 1: Lartas SKI</span>
              <?php elseif ($selected['option_code'] === 'AMA_KARANTINA'): ?>
                <span class="badge text-bg-success">Opsi 2: Karantina</span>
              <?php endif; ?>
              <?php if ($selected['company_code'] === 'AA' && (int) $selected['has_bc25'] === 1): ?>
                <span class="badge text-bg-secondary">BC 2.5: <?= e($selected['bc25_status']) ?></span>
              <?php endif; ?>
            </div>
            <h2 class="h5 fw-bold mb-1"><?= e($selected['project_name']) ?></h2>
            <div class="small text-muted">
              <?= e($selected['supplier_name'] ?: 'Supplier belum diisi') ?>
              <?= $selected['bl_number'] ? ' • B/L: ' . e($selected['bl_number']) : '' ?>
              <?= $selected['container_no'] ? ' • ' . e($selected['container_no']) . ' (' . e($selected['container_size']) . ')' : '' ?>
            </div>
          </div>
          <div class="d-flex flex-wrap gap-2">
            <button type="button" class="btn btn-sm btn-outline-secondary" data-bs-toggle="modal" data-bs-target="#modalEditProject">
              <i class="bi bi-pencil me-1"></i>Edit
            </button>
            <form method="post" action="/">
              <?= csrf_field() ?>
              <input type="hidden" name="action" value="update_stage">
              <input type="hidden" name="id" value="<?= (int) $selected['id'] ?>">
              <input type="hidden" name="stage" value="<?= $isClosed ? 'SPPB_BONGKAR' : 'CLOSING' ?>">
              <input type="hidden" name="return_to" value="<?= e($returnUrl) ?>">
              <?php if ($isClosed): ?>
                <button type="submit" class="btn btn-sm btn-outline-dark">
                  <i class="bi bi-arrow-counterclockwise me-1"></i>Buka Kembali
                </button>
              <?php else: ?>
                <button type="submit" id="btnClosingProject" data-missing-required="<?= $prog['missing_required'] ?>" class="btn btn-sm btn-teal">
                  <i class="bi bi-check2-circle me-1"></i>Closing / Selesai
                </button>
              <?php endif; ?>
            </form>
          </div>
        </div>

        <!-- Alerts inside project -->
        <?php if ($isClosed && $prog['missing_required'] > 0): ?>
          <div class="alert alert-danger py-2 px-3 small mb-3">
            <i class="bi bi-exclamation-triangle-fill me-1"></i>
            <strong>Reminder Kurang Dokumen Saat Closing:</strong> Project sudah ditutup namun masih kurang <?= $prog['missing_required'] ?> dokumen wajib (<?= e(implode(', ', $prog['missing_labels'])) ?>).
          </div>
        <?php elseif (!$isClosed && !empty($selected['eta_date']) && empty($selected['discharge_date']) && $etaDays !== null && $etaDays <= (int) ($settings['eta_reminder_days'] ?? 7)): ?>
          <div class="alert alert-<?= $etaDays <= 0 ? 'danger' : 'warning' ?> py-2 px-3 small mb-3">
            <i class="bi bi-ship me-1"></i>
            <strong>Reminder ETA / Kapal Datang:</strong>
            <?= $etaDays < 0 ? 'Melewati ETA ' . abs($etaDays) . ' hari' : ($etaDays === 0 ? 'Kapal tiba HARI INI' : "Kapal tiba dalam {$etaDays} hari") ?>
            (<?= e(Format::dateId($selected['eta_date'])) ?><?= $selected['vessel_name'] ? ' — ' . e($selected['vessel_name']) : '' ?>).
          </div>
        <?php endif; ?>

        <!-- Sequential 6-step Workflow Stepper -->
        <div class="mb-4">
          <div class="d-flex justify-content-between align-items-center mb-1">
            <span class="small fw-bold text-uppercase text-secondary">Urutan Project (Awal &rarr; Closing)</span>
            <span class="small text-muted">Klik tahap untuk memperbarui</span>
          </div>
          <div class="flow-stepper">
            <?php foreach (CompanyRules::STAGE_ORDER as $idx => $st):
              $isDone = $currentIdx !== false && $idx < $currentIdx;
              $isCur = $st === $selected['stage'];
            ?>
              <form method="post" action="/" class="flex-fill">
                <?= csrf_field() ?>
                <input type="hidden" name="action" value="update_stage">
                <input type="hidden" name="id" value="<?= (int) $selected['id'] ?>">
                <input type="hidden" name="stage" value="<?= e($st) ?>">
                <input type="hidden" name="return_to" value="<?= e($returnUrl) ?>">
                <button type="submit" class="flow-step w-100 <?= $isDone ? 'done' : '' ?> <?= $isCur ? 'current' : '' ?>">
                  <span class="step-dot"><?= $isDone ? '<i class="bi bi-check-lg"></i>' : ($idx + 1) ?></span>
                  <span><?= e($stageLabels[$st]) ?></span>
                </button>
              </form>
            <?php endforeach; ?>
          </div>
        </div>

        <!-- AA Special Section: BC 2.5 follow-up (requires LS) -->
        <?php if ($selected['company_code'] === 'AA'): ?>
          <div class="card border-info-subtle bg-info-subtle bg-opacity-10 mb-4">
            <div class="card-body py-2 px-3">
              <div class="fw-bold small mb-2"><i class="bi bi-arrow-left-right me-1"></i>Lanjutan BC 2.5 dari Project BC 2.3 (Dokumen LS)</div>
              <form method="post" action="/" class="row g-2 align-items-end">
                <?= csrf_field() ?>
                <input type="hidden" name="action" value="update_bc25">
                <input type="hidden" name="project_id" value="<?= (int) $selected['id'] ?>">
                <input type="hidden" name="return_to" value="<?= e($returnUrl) ?>">
                <div class="col-md-3 col-lg-4">
                  <div class="form-check">
                    <input class="form-check-input" type="checkbox" id="chkHasBc25" name="has_bc25" value="1" <?= (int) $selected['has_bc25'] === 1 ? 'checked' : '' ?>>
                    <label class="form-check-label small fw-semibold" for="chkHasBc25">Ada BC 2.5 (Aktifkan LS)</label>
                  </div>
                </div>
                <div class="col-md-4 col-lg-3">
                  <label class="form-label small mb-0 text-muted">No. Aju BC 2.5</label>
                  <input type="text" name="bc25_no_aju" class="form-control form-control-sm mono" value="<?= e($selected['bc25_no_aju']) ?>" placeholder="000025-...">
                </div>
                <div class="col-md-3 col-lg-3">
                  <label class="form-label small mb-0 text-muted">Status</label>
                  <select name="bc25_status" class="form-select form-select-sm">
                    <?php foreach (['BELUM' => 'Belum', 'PROSES' => 'Proses', 'SELESAI' => 'Selesai'] as $sk => $sl): ?>
                      <option value="<?= e($sk) ?>" <?= $selected['bc25_status'] === $sk ? 'selected' : '' ?>><?= e($sl) ?></option>
                    <?php endforeach; ?>
                  </select>
                </div>
                <div class="col-md-2">
                  <button type="submit" class="btn btn-sm btn-navy w-100">Simpan</button>
                </div>
              </form>
            </div>
          </div>
        <?php endif; ?>

        <!-- Documents Checklist -->
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
          <div>
            <h3 class="h6 fw-bold mb-0">
              Dokumen Kelengkapan
              <span id="docProgressBadge" class="badge mono ms-1 <?= $prog['missing_required'] === 0 && $prog['total'] > 0 ? 'text-bg-success' : 'text-bg-warning' ?>">
                <?= $prog['done'] ?>/<?= $prog['total'] ?> (<?= $prog['pct'] ?>%)
              </span>
            </h3>
            <div id="docProgressSummary" class="small text-muted">
              <?= $prog['missing_required'] > 0 ? "{$prog['missing_required']} dokumen wajib belum lengkap." : 'Semua dokumen wajib sudah lengkap!' ?>
            </div>
          </div>
          <div class="d-flex gap-1">
            <button type="button" class="btn btn-sm btn-outline-secondary"
              data-copy-text="<?= e(WhatsApp::projectSummary($selected)) ?>"
              data-copy-msg="Ringkasan project disalin untuk WhatsApp.">
              <i class="bi bi-whatsapp me-1"></i>Status WA
            </button>
            <button type="button" class="btn btn-sm btn-outline-success"
              data-copy-text="<?= e(WhatsApp::missingDocsRequest($selected)) ?>"
              data-copy-msg="Daftar kekurangan dokumen disalin untuk WhatsApp.">
              <i class="bi bi-chat-text me-1"></i>Minta Dok.
            </button>
          </div>
        </div>
        <div class="progress mb-3" style="height: 8px;">
          <div id="docProgressBar" class="progress-bar <?= $prog['missing_required'] === 0 ? 'bg-success' : 'bg-info' ?>" style="width: <?= $prog['pct'] ?>%"></div>
        </div>

        <div class="border rounded-3 overflow-hidden mb-3">
          <?php
          $renderDocRow = static function (array $doc) use ($returnUrl): void {
            $isNeeded = (int) $doc['is_needed'] === 1;
            $isChecked = (int) $doc['is_checked'] === 1;
            $isOptionalToggle = in_array($doc['doc_code'], ['LARTAS_DI'], true);
            $isAuto = (int) $doc['is_auto_filled'] === 1;
          ?>
            <div class="doc-item-row flex-wrap <?= !$isNeeded ? 'doc-disabled' : '' ?>">
              <div class="d-flex align-items-center gap-2 flex-grow-1" style="min-width: 220px;">
                <input type="checkbox"
                  class="doc-check-input js-doc-toggle"
                  data-doc-id="<?= (int) $doc['id'] ?>"
                  data-required="<?= (int) $doc['is_required'] ?>"
                  <?= $isChecked ? 'checked' : '' ?>
                  <?= !$isNeeded ? 'disabled' : '' ?>>
                <div class="min-w-0">
                  <div class="fw-medium js-doc-label <?= $isChecked ? 'text-decoration-line-through text-muted' : '' ?>">
                    <?= e($doc['doc_label']) ?>
                  </div>
                  <div class="d-flex flex-wrap gap-1 mt-1">
                    <?php if ($isAuto): ?>
                      <span class="badge text-bg-success" style="font-size: 0.65rem;">Otomatis Terisi</span>
                    <?php endif; ?>
                    <?php if ($doc['doc_group'] === 'BC25'): ?>
                      <span class="badge text-bg-info text-dark" style="font-size: 0.65rem;">BC 2.5</span>
                    <?php endif; ?>
                    <?php if (!$isNeeded): ?>
                      <span class="badge text-bg-light border text-secondary" style="font-size: 0.65rem;">Tidak Dibutuhkan</span>
                    <?php elseif ($isChecked): ?>
                      <span class="badge text-bg-success js-doc-status" style="font-size: 0.65rem;">Ada</span>
                    <?php elseif ((int) $doc['is_required'] === 1): ?>
                      <span class="badge text-bg-danger js-doc-status" style="font-size: 0.65rem;">Wajib</span>
                    <?php else: ?>
                      <span class="badge text-bg-light border text-secondary js-doc-status" style="font-size: 0.65rem;">Opsional</span>
                    <?php endif; ?>
                  </div>
                </div>
              </div>

              <div class="d-flex align-items-center gap-2 ms-auto">
                <?php if ($isOptionalToggle): ?>
                  <div class="form-check form-switch mb-0" title="Aktifkan jika Lartas DI dibutuhkan">
                    <input class="form-check-input js-doc-needed-toggle" type="checkbox" data-doc-id="<?= (int) $doc['id'] ?>" <?= $isNeeded ? 'checked' : '' ?>>
                    <label class="form-check-label small text-muted">Dibutuhkan</label>
                  </div>
                <?php endif; ?>

                <form method="post" action="/" class="d-flex gap-1 js-doc-ref-form">
                  <?= csrf_field() ?>
                  <input type="hidden" name="action" value="update_doc_ref">
                  <input type="hidden" name="doc_id" value="<?= (int) $doc['id'] ?>">
                  <input type="text" name="doc_ref" value="<?= e($doc['doc_ref']) ?>" class="form-control form-control-sm mono" style="width: 145px;" placeholder="No. dok..." <?= !$isNeeded ? 'disabled' : '' ?>>
                  <button type="submit" class="btn btn-sm btn-outline-secondary" title="Simpan nomor dokumen" <?= !$isNeeded ? 'disabled' : '' ?>><i class="bi bi-save"></i></button>
                </form>

                <?php if ($doc['doc_code'] === 'CUSTOM'): ?>
                  <form method="post" action="/">
                    <?= csrf_field() ?>
                    <input type="hidden" name="action" value="delete_doc">
                    <input type="hidden" name="doc_id" value="<?= (int) $doc['id'] ?>">
                    <input type="hidden" name="return_to" value="<?= e($returnUrl) ?>">
                    <button type="submit" class="btn btn-sm btn-outline-danger" title="Hapus"><i class="bi bi-trash"></i></button>
                  </form>
                <?php endif; ?>
              </div>
            </div>
          <?php }; ?>

          <?php foreach ($mainDocs as $d) $renderDocRow($d); ?>
          <?php foreach ($bc25Docs as $d) $renderDocRow($d); ?>
          <?php foreach ($extraDocs as $d) $renderDocRow($d); ?>

          <form method="post" action="/" class="p-2 px-3 bg-light border-top d-flex flex-wrap gap-2 align-items-center">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="add_custom_doc">
            <input type="hidden" name="project_id" value="<?= (int) $selected['id'] ?>">
            <input type="hidden" name="return_to" value="<?= e($returnUrl) ?>">
            <input type="text" name="doc_label" class="form-control form-control-sm flex-grow-1" style="min-width: 200px;" placeholder="Tambah dokumen tambahan lain..." required>
            <select name="is_required" class="form-select form-select-sm" style="width: auto;">
              <option value="1">Wajib</option>
              <option value="0">Opsional</option>
            </select>
            <button type="submit" class="btn btn-sm btn-navy"><i class="bi bi-plus-lg me-1"></i>Tambah</button>
          </form>
        </div>

        <!-- Summary Info Grid -->
        <div class="row g-2 bg-light rounded border p-2 mb-3 small">
          <div class="col-6 col-md-3">
            <div class="text-muted">ETA Kapal</div>
            <div class="fw-semibold"><?= e(Format::dateId($selected['eta_date'])) ?></div>
          </div>
          <div class="col-6 col-md-3">
            <div class="text-muted">Target Closing</div>
            <div class="fw-semibold"><?= e(Format::dateId($selected['target_closing_date'])) ?></div>
          </div>
          <div class="col-6 col-md-3">
            <div class="text-muted">Nilai CIF</div>
            <div class="fw-semibold mono"><?= e(Format::fx((float) $selected['cif_value'], $selected['currency'])) ?></div>
          </div>
          <div class="col-6 col-md-3">
            <div class="text-muted">No. Aju / Jalur</div>
            <div class="fw-semibold mono text-truncate"><?= e($selected['no_aju'] ?: '—') ?></div>
            <span class="badge text-bg-light border"><?= e(CompanyRules::LANE_LABELS[$selected['lane']] ?? $selected['lane']) ?></span>
          </div>
        </div>

        <?php if (!empty($selected['notes'])): ?>
          <div class="alert alert-warning py-2 px-3 small mb-3">
            <strong>Catatan:</strong> <?= e($selected['notes']) ?>
          </div>
        <?php endif; ?>

        <div class="d-flex justify-content-between align-items-center pt-2 border-top">
          <span class="small text-muted">Diperbarui: <?= e($selected['updated_at']) ?></span>
          <form method="post" action="/" onsubmit="return confirm('Hapus project ini beserta seluruh dokumennya?');">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="delete_project">
            <input type="hidden" name="id" value="<?= (int) $selected['id'] ?>">
            <button type="submit" class="btn btn-sm btn-outline-danger"><i class="bi bi-trash me-1"></i>Hapus Project</button>
          </form>
        </div>
      </div>

      <!-- Edit Project Modal -->
      <div class="modal fade" id="modalEditProject" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-lg modal-dialog-scrollable">
          <form method="post" action="/" class="modal-content">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="update_project">
            <input type="hidden" name="id" value="<?= (int) $selected['id'] ?>">
            <input type="hidden" name="return_to" value="<?= e($returnUrl) ?>">
            <div class="modal-header">
              <h5 class="modal-title fw-bold">Edit Project — <?= e($selected['project_code']) ?></h5>
              <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
            </div>
            <div class="modal-body">
              <div class="row g-3">
                <div class="col-md-8">
                  <label class="form-label small fw-semibold">Nama Project</label>
                  <input type="text" name="project_name" class="form-control" value="<?= e($selected['project_name']) ?>" required>
                </div>
                <div class="col-md-4">
                  <label class="form-label small fw-semibold">Jalur</label>
                  <select name="lane" class="form-select">
                    <?php foreach (CompanyRules::LANE_LABELS as $lk => $ll): ?>
                      <option value="<?= e($lk) ?>" <?= $selected['lane'] === $lk ? 'selected' : '' ?>><?= e($ll) ?></option>
                    <?php endforeach; ?>
                  </select>
                </div>
                <div class="col-md-4">
                  <label class="form-label small fw-semibold">No. Aju</label>
                  <input type="text" name="no_aju" class="form-control mono" value="<?= e($selected['no_aju']) ?>">
                </div>
                <div class="col-md-4">
                  <label class="form-label small fw-semibold">No. B/L</label>
                  <input type="text" name="bl_number" class="form-control mono" value="<?= e($selected['bl_number']) ?>">
                </div>
                <div class="col-md-4">
                  <label class="form-label small fw-semibold">No. Kontainer</label>
                  <input type="text" name="container_no" class="form-control mono" value="<?= e($selected['container_no']) ?>">
                </div>
                <div class="col-md-4">
                  <label class="form-label small fw-semibold">Nama Kapal</label>
                  <input type="text" name="vessel_name" class="form-control" value="<?= e($selected['vessel_name']) ?>">
                </div>
                <div class="col-md-4">
                  <label class="form-label small fw-semibold">ETA / Kapal Datang</label>
                  <input type="date" name="eta_date" class="form-control" value="<?= e($selected['eta_date'] ?? '') ?>">
                </div>
                <div class="col-md-4">
                  <label class="form-label small fw-semibold">Tgl Bongkar (Hentikan Reminder ETA)</label>
                  <input type="date" name="discharge_date" class="form-control" value="<?= e($selected['discharge_date'] ?? '') ?>">
                </div>
                <div class="col-md-4">
                  <label class="form-label small fw-semibold">Target Closing</label>
                  <input type="date" name="target_closing_date" class="form-control" value="<?= e($selected['target_closing_date'] ?? '') ?>">
                </div>
                <div class="col-md-4">
                  <label class="form-label small fw-semibold">Valuta</label>
                  <select name="currency" class="form-select">
                    <?php foreach (['USD', 'EUR', 'CNY', 'SGD', 'JPY', 'KRW', 'MYR', 'AUD', 'IDR'] as $cur): ?>
                      <option value="<?= e($cur) ?>" <?= $selected['currency'] === $cur ? 'selected' : '' ?>><?= e($cur) ?></option>
                    <?php endforeach; ?>
                  </select>
                </div>
                <div class="col-md-4">
                  <label class="form-label small fw-semibold">Nilai CIF</label>
                  <input type="number" step="0.01" min="0" name="cif_value" class="form-control mono" value="<?= e($selected['cif_value']) ?>">
                </div>
                <div class="col-md-4">
                  <label class="form-label small fw-semibold">Nopen</label>
                  <input type="text" name="nopen" class="form-control mono" value="<?= e($selected['nopen']) ?>">
                </div>
                <div class="col-md-4">
                  <label class="form-label small fw-semibold">Kode Billing</label>
                  <input type="text" name="billing_code" class="form-control mono" value="<?= e($selected['billing_code']) ?>">
                </div>
                <div class="col-md-4 d-flex align-items-end">
                  <div class="form-check mb-2">
                    <input class="form-check-input" type="checkbox" name="billing_paid" value="1" id="editBillPaid" <?= (int) $selected['billing_paid'] === 1 ? 'checked' : '' ?>>
                    <label class="form-check-label small" for="editBillPaid">Billing sudah lunas</label>
                  </div>
                </div>
                <div class="col-md-6">
                  <label class="form-label small fw-semibold">Supplier</label>
                  <input type="text" name="supplier_name" class="form-control" value="<?= e($selected['supplier_name']) ?>">
                </div>
                <div class="col-md-6">
                  <label class="form-label small fw-semibold">Komoditas</label>
                  <input type="text" name="commodity" class="form-control" value="<?= e($selected['commodity']) ?>">
                </div>
                <div class="col-12">
                  <label class="form-label small fw-semibold">Catatan</label>
                  <textarea name="notes" rows="2" class="form-control"><?= e($selected['notes'] ?? '') ?></textarea>
                </div>
              </div>
            </div>
            <div class="modal-footer bg-light">
              <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Batal</button>
              <button type="submit" class="btn btn-teal">Simpan Perubahan</button>
            </div>
          </form>
        </div>
      </div>
    <?php endif; ?>
  </div>
</div>

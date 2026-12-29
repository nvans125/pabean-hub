<?php

declare(strict_types=1);

use PabeanHub\Domain\Constants;
use PabeanHub\Domain\Format;
use PabeanHub\Domain\WhatsApp;

$tab = get_str($_GET, 'tab', 'active');
$q = get_str($_GET, 'q');
$selectedId = get_str($_GET, 'selected');

$activeList = [];
$readyList = [];
$closedList = [];

foreach ($shipments as $s) {
    $prog = Format::checklistProgress($s['checklist'] ?? []);
    if ($s['status'] === 'DONE') {
        $closedList[] = $s;
    } else {
        $activeList[] = $s;
        if ($prog['missing_required'] === 0 && $prog['total'] > 0) {
            $readyList[] = $s;
        }
    }
}

$baseList = match ($tab) {
    'ready' => $readyList,
    'closed' => $closedList,
    'all' => $shipments,
    default => $activeList,
};

$filtered = array_values(array_filter($baseList, static function (array $s) use ($q): bool {
    if ($q === '') {
        return true;
    }
    $hay = strtolower(implode(' ', [
        $s['project_name'] ?? '',
        $s['project_code'] ?? '',
        $s['importer_name'] ?? '',
        $s['commodity'] ?? '',
        $s['bl_awb'] ?? '',
        $s['container_no'] ?? '',
        $s['no_aju'] ?? '',
        $s['pic'] ?? '',
    ]));
    return str_contains($hay, strtolower($q));
}));

$selected = null;
foreach ($filtered as $s) {
    if ($s['id'] === $selectedId) {
        $selected = $s;
        break;
    }
}
if ($selected === null && $selectedId !== '') {
    foreach ($shipments as $s) {
        if ($s['id'] === $selectedId) {
            $selected = $s;
            break;
        }
    }
}
if ($selected === null && $filtered !== []) {
    $selected = $filtered[0];
}
$today = Format::todayIso();
?>
<div class="stack-lg">
  <div class="page-header" style="margin-bottom:0">
    <div>
      <h1 class="page-title">Tracking Project &amp; Dokumen PIB</h1>
      <p class="page-subtitle">Pantau setiap project dari persiapan dokumen PIB hingga <strong>Closing / Selesai</strong>. Centang dokumen jika sudah diterima.</p>
    </div>
    <div class="page-actions">
      <a href="/?export=shipments_csv" class="btn btn-secondary" style="text-decoration:none">↓ Ekspor CSV</a>
      <button id="btn-new-project" type="button" class="btn btn-primary" data-open-modal="project-create-modal">+ Project Baru</button>
    </div>
  </div>

  <!-- Summary KPIs -->
  <div class="grid-4">
    <div class="kpi-card">
      <div class="kpi-label"><span>Project Berjalan</span></div>
      <div class="kpi-value"><?= count($activeList) ?></div>
      <div class="kpi-meta">Sedang diproses sebelum closing</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label"><span>Dokumen Wajib Lengkap</span></div>
      <div class="kpi-value" style="color:var(--teal-700)"><?= count($readyList) ?></div>
      <div class="kpi-meta">Siap lanjut / siap closing</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label"><span>Closing / Selesai</span></div>
      <div class="kpi-value" style="color:var(--green-700)"><?= count($closedList) ?></div>
      <div class="kpi-meta">Total arsip project tuntas</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label"><span>Total Project</span></div>
      <div class="kpi-value"><?= count($shipments) ?></div>
      <div class="kpi-meta">Tersimpan di database SQLite</div>
    </div>
  </div>

  <div class="grid-overview" style="grid-template-columns:340px minmax(0,1fr)">
    <!-- Left Column: Filter & Project List -->
    <section class="surface">
      <div class="surface-header" style="flex-direction:column;align-items:stretch;gap:10px">
        <div class="tabs" style="width:100%;display:grid;grid-template-columns:repeat(4,1fr)">
          <a href="<?= e(page_url('projects', ['tab' => 'active', 'q' => $q])) ?>" class="tab-btn <?= $tab === 'active' ? 'active' : '' ?>" style="text-decoration:none;text-align:center;padding:6px 4px">Aktif (<?= count($activeList) ?>)</a>
          <a href="<?= e(page_url('projects', ['tab' => 'ready', 'q' => $q])) ?>" class="tab-btn <?= $tab === 'ready' ? 'active' : '' ?>" style="text-decoration:none;text-align:center;padding:6px 4px">Siap (<?= count($readyList) ?>)</a>
          <a href="<?= e(page_url('projects', ['tab' => 'closed', 'q' => $q])) ?>" class="tab-btn <?= $tab === 'closed' ? 'active' : '' ?>" style="text-decoration:none;text-align:center;padding:6px 4px">Selesai</a>
          <a href="<?= e(page_url('projects', ['tab' => 'all', 'q' => $q])) ?>" class="tab-btn <?= $tab === 'all' ? 'active' : '' ?>" style="text-decoration:none;text-align:center;padding:6px 4px">Semua</a>
        </div>
        <form method="get" action="/" style="display:flex;gap:6px">
          <input type="hidden" name="page" value="projects">
          <input type="hidden" name="tab" value="<?= e($tab) ?>">
          <input name="q" class="input input-sm" placeholder="Cari nama project, kode, B/L..." value="<?= e($q) ?>">
          <button type="submit" class="btn btn-secondary btn-sm">Cari</button>
        </form>
      </div>

      <div>
        <?php if ($filtered === []): ?>
          <div class="empty-state" style="padding:28px 16px">
            <p class="text-sm">Belum ada project pada kategori ini.</p>
            <button type="button" class="btn btn-primary btn-sm" data-open-modal="project-create-modal">+ Buat Project</button>
          </div>
        <?php else: ?>
          <?php foreach ($filtered as $s): ?>
            <?php
            $prog = Format::checklistProgress($s['checklist'] ?? []);
            $isSel = $selected && $selected['id'] === $s['id'];
            $pTitle = ($s['project_name'] ?? '') !== '' ? $s['project_name'] : $s['commodity'];
            $isClosed = $s['status'] === 'DONE';
            ?>
            <a
              href="<?= e(page_url('projects', ['tab' => $tab, 'q' => $q, 'selected' => $s['id']])) ?>"
              class="watch-item"
              style="display:block;text-decoration:none;color:inherit;<?= $isSel ? 'background:var(--teal-50)' : '' ?>"
            >
              <div class="row-between" style="margin-bottom:3px;gap:6px">
                <span class="mono text-xs text-muted"><?= e(($s['project_code'] ?? '') ?: $s['doc_type']) ?></span>
                <?php if ($isClosed): ?>
                  <span class="badge badge-green" style="font-size:.66rem">Closing</span>
                <?php else: ?>
                  <span class="badge mono <?= $prog['missing_required'] === 0 ? 'badge-teal' : 'badge-amber' ?>" data-list-badge="<?= e($s['id']) ?>" style="font-size:.66rem"><?= $prog['done'] ?>/<?= $prog['total'] ?> dok</span>
                <?php endif; ?>
              </div>
              <div class="font-semibold text-sm truncate"><?= e($pTitle) ?></div>
              <div class="text-xs text-muted truncate" style="margin-bottom:6px"><?= e($s['importer_name']) ?> • <?= e($s['doc_type']) ?></div>
              <div class="progress-track" style="height:5px">
                <div class="progress-fill <?= $isClosed || $prog['pct'] === 100 ? 'green' : '' ?>" data-list-bar="<?= e($s['id']) ?>" style="width:<?= $prog['pct'] ?>%"></div>
              </div>
              <div class="row-between text-xs text-muted" style="margin-top:5px">
                <span><?= e(Constants::STATUS_LABELS[$s['status']] ?? $s['status']) ?></span>
                <?php if ($isClosed && !empty($s['closed_at'])): ?>
                  <span>Ditutup <?= e(Format::dateId($s['closed_at'])) ?></span>
                <?php elseif (!empty($s['target_closing_date'])): ?>
                  <span>Target <?= e(Format::dateId($s['target_closing_date'])) ?></span>
                <?php endif; ?>
              </div>
            </a>
          <?php endforeach; ?>
        <?php endif; ?>
      </div>
    </section>

    <!-- Right Column: Active Project Workspace -->
    <?php if ($selected !== null): ?>
      <?php
      $pChecklist = $selected['checklist'] ?? [];
      $pProg = Format::checklistProgress($pChecklist);
      $pTitle = ($selected['project_name'] ?? '') !== '' ? $selected['project_name'] : $selected['commodity'];
      $pIsClosed = $selected['status'] === 'DONE';
      $currentIdx = array_search($selected['status'], Constants::STATUS_ORDER, true);
      $currentIdx = $currentIdx === false ? 0 : (int) $currentIdx;
      $waMissing = WhatsApp::missingDocs($selected, $pChecklist);
      $waUpdate = WhatsApp::shipmentUpdate($selected);
      ?>
      <section class="surface stack-md" style="padding-bottom:6px">
        <!-- Project Header -->
        <div class="surface-header" style="flex-wrap:wrap;align-items:flex-start;gap:12px">
          <div style="min-width:0;flex:1">
            <div class="row-gap" style="gap:6px;margin-bottom:6px">
              <?php if (!empty($selected['project_code'])): ?>
                <span class="badge badge-slate mono"><?= e($selected['project_code']) ?></span>
              <?php endif; ?>
              <span class="badge badge-teal"><?= e($selected['doc_type']) ?></span>
              <?= lane_badge($selected['lane']) ?>
              <?= status_badge($selected['status']) ?>
              <?= free_time_badge($selected) ?>
            </div>
            <h2 class="surface-title" style="font-size:1.2rem;line-height:1.25"><?= e($pTitle) ?></h2>
            <p class="text-xs text-muted" style="margin-top:4px">
              <?= e($selected['importer_name']) ?>
              <?php if (!empty($selected['bl_awb'])): ?> • B/L: <span class="mono"><?= e($selected['bl_awb']) ?></span><?php endif; ?>
              <?php if (!empty($selected['container_no'])): ?> • <span class="mono"><?= e($selected['container_no']) ?></span> (<?= e($selected['container_size']) ?>)<?php endif; ?>
              <?php if (!empty($selected['pic'])): ?> • PIC: <?= e($selected['pic']) ?><?php endif; ?>
            </p>
          </div>

          <div class="row-gap">
            <a href="<?= e(page_url('projects', ['tab' => $tab, 'selected' => $selected['id'], 'edit' => $selected['id']])) ?>" class="btn btn-secondary btn-sm" style="text-decoration:none">Edit Project</a>
            <form method="post" action="/">
              <?= csrf_field() ?>
              <input type="hidden" name="action" value="toggle_closing">
              <input type="hidden" name="return_page" value="projects">
              <input type="hidden" name="id" value="<?= e($selected['id']) ?>">
              <input type="hidden" name="close" value="<?= $pIsClosed ? '0' : '1' ?>">
              <?php if ($pIsClosed): ?>
                <button type="submit" class="btn btn-secondary btn-sm">Buka Kembali</button>
              <?php else: ?>
                <button
                  id="btn-close-project"
                  type="submit"
                  class="btn btn-teal btn-sm"
                  <?= $pProg['missing_required'] > 0 ? 'onclick="return confirm(\'Masih ada ' . $pProg['missing_required'] . ' dokumen wajib PIB yang belum dicentang. Tetap tutup / Closing project ini?\')"' : '' ?>
                >
                  ✓ Closing / Selesai
                </button>
              <?php endif; ?>
            </form>
          </div>
        </div>

        <div class="surface-body stack-lg" style="padding-top:4px">
          <?php if ($pIsClosed): ?>
            <div class="notice notice-teal">
              <span><strong>Project telah Closing / Selesai</strong><?= !empty($selected['closed_at']) ? ' pada ' . e(Format::dateId($selected['closed_at'])) : '' ?>. Seluruh arsip dokumen PIB tetap tersimpan dan bisa dibuka kembali kapan saja.</span>
            </div>
          <?php endif; ?>

          <!-- Progress Tahapan ke Closing -->
          <div>
            <div class="row-between" style="margin-bottom:8px">
              <span class="text-xs font-semibold text-secondary">TAHAPAN PROJECT HINGGA CLOSING</span>
              <span class="text-xs text-muted">
                <?php if (!empty($selected['target_closing_date']) && !$pIsClosed): ?>
                  Target Closing: <strong><?= e(Format::dateId($selected['target_closing_date'])) ?></strong>
                <?php else: ?>
                  Klik tahap untuk memperbarui status
                <?php endif; ?>
              </span>
            </div>
            <div class="stepper">
              <?php foreach (Constants::STATUS_ORDER as $idx => $st): ?>
                <?php $completed = $idx < $currentIdx; $current = $idx === $currentIdx; ?>
                <form method="post" action="/" style="flex:1;min-width:68px;display:flex">
                  <?= csrf_field() ?>
                  <input type="hidden" name="action" value="quick_update_shipment">
                  <input type="hidden" name="return_page" value="projects">
                  <input type="hidden" name="id" value="<?= e($selected['id']) ?>">
                  <input type="hidden" name="status" value="<?= e($st) ?>">
                  <input type="hidden" name="lane" value="<?= e($selected['lane']) ?>">
                  <?php if (!empty($selected['billing_paid'])): ?><input type="hidden" name="billing_paid" value="1"><?php endif; ?>
                  <button type="submit" class="step-node <?= $completed ? 'completed' : '' ?> <?= $current ? 'current' : '' ?>" style="width:100%">
                    <span class="step-circle"><?= $completed ? '✓' : ($idx + 1) ?></span>
                    <span class="step-label"><?= e(Constants::STATUS_LABELS[$st]) ?></span>
                  </button>
                </form>
              <?php endforeach; ?>
            </div>
          </div>

          <!-- PIB Document Checklist -->
          <div>
            <div class="row-between" style="margin-bottom:8px;flex-wrap:wrap;gap:8px">
              <div>
                <h3 class="surface-title" style="font-size:.96rem">
                  Dokumen Kelengkapan PIB
                  <span id="active-doc-counter" class="badge mono <?= $pProg['pct'] === 100 ? 'badge-green' : ($pProg['missing_required'] > 0 ? 'badge-amber' : 'badge-teal') ?>" style="margin-left:6px">
                    <?= $pProg['done'] ?>/<?= $pProg['total'] ?> (<?= $pProg['pct'] ?>%)
                  </span>
                </h3>
                <p id="active-doc-hint" class="text-xs text-muted" style="margin-top:2px">
                  <?= $pProg['missing_required'] > 0 ? "{$pProg['missing_required']} dokumen wajib belum dicentang." : 'Semua dokumen wajib sudah lengkap!' ?> Centang langsung jika dokumen sudah ada.
                </p>
              </div>
              <div class="row-gap">
                <button type="button" class="btn btn-secondary btn-sm" data-copy-text="<?= e($waUpdate) ?>" data-copy-msg="Status project disalin (format WA).">Copy Status WA</button>
                <button type="button" class="btn btn-teal btn-sm" data-copy-text="<?= e($waMissing) ?>" data-copy-msg="Pesan kekurangan dokumen disalin (format WA).">Minta Kekurangan (WA)</button>
              </div>
            </div>

            <div class="progress-track" style="margin-bottom:12px;height:8px">
              <div id="active-doc-bar" class="progress-fill <?= $pProg['pct'] === 100 ? 'green' : '' ?>" style="width:<?= $pProg['pct'] ?>%"></div>
            </div>

            <div class="surface" id="project-checklist-card" data-shipment-id="<?= e($selected['id']) ?>">
              <?php if ($pChecklist === []): ?>
                <div class="empty-state" style="padding:20px">Belum ada item dokumen. Tambahkan di bawah.</div>
              <?php else: ?>
                <?php foreach ($pChecklist as $chk): ?>
                  <?php $checked = !empty($chk['checked']); $req = !empty($chk['required']); ?>
                  <div class="check-row" style="align-items:center;justify-content:space-between;gap:10px">
                    <form method="post" action="/" class="js-ajax-checklist-form" style="display:flex;align-items:center;gap:12px;flex:1;min-width:0">
                      <?= csrf_field() ?>
                      <input type="hidden" name="action" value="toggle_checklist">
                      <input type="hidden" name="return_page" value="projects">
                      <input type="hidden" name="detail_id" value="<?= e($selected['id']) ?>">
                      <input type="hidden" name="item_id" value="<?= e($chk['id']) ?>">
                      <label style="display:flex;align-items:center;gap:11px;cursor:pointer;flex:1;min-width:0">
                        <input
                          type="checkbox"
                          class="check-box js-checklist-checkbox"
                          style="margin-top:0;width:18px;height:18px"
                          <?= $checked ? 'checked' : '' ?>
                        >
                        <span class="js-checklist-text" style="flex:1;font-size:.86rem;<?= $checked ? 'text-decoration:line-through;color:var(--text-muted)' : 'color:var(--text-primary);font-weight:500' ?>">
                          <?= e($chk['label']) ?>
                        </span>
                      </label>
                      <span class="row-gap" style="gap:5px;flex-shrink:0">
                        <span class="badge badge-slate" style="font-size:.64rem;padding:1px 6px"><?= e(str_replace('_', ' ', $chk['category'])) ?></span>
                        <span
                          class="badge js-req-badge <?= $checked ? 'badge-green' : ($req ? 'badge-red' : 'badge-slate') ?>"
                          data-required="<?= $req ? '1' : '0' ?>"
                          style="font-size:.64rem;padding:1px 6px;<?= (!$checked && !$req) ? 'display:none' : '' ?>"
                        ><?= $checked ? 'Ada' : ($req ? 'Wajib' : '') ?></span>
                      </span>
                    </form>
                    <form method="post" action="/" style="flex-shrink:0">
                      <?= csrf_field() ?>
                      <input type="hidden" name="action" value="delete_checklist_item">
                      <input type="hidden" name="return_page" value="projects">
                      <input type="hidden" name="detail_id" value="<?= e($selected['id']) ?>">
                      <input type="hidden" name="item_id" value="<?= e($chk['id']) ?>">
                      <button type="submit" class="btn btn-ghost btn-icon" style="width:28px;height:28px" aria-label="Hapus dokumen <?= e($chk['label']) ?>" title="Hapus item">✕</button>
                    </form>
                  </div>
                <?php endforeach; ?>
              <?php endif; ?>

              <!-- Add custom PIB document -->
              <form method="post" action="/" style="display:flex;gap:8px;padding:12px 14px;border-top:1px solid var(--border-subtle);background:var(--bg-subtle);flex-wrap:wrap;align-items:center">
                <?= csrf_field() ?>
                <input type="hidden" name="action" value="add_checklist_item">
                <input type="hidden" name="return_page" value="projects">
                <input type="hidden" name="shipment_id" value="<?= e($selected['id']) ?>">
                <input name="label" class="input input-sm" style="flex:1;min-width:200px" placeholder="Tambah dokumen PIB lain (mis. SKI BPOM, LS, Form E, Surat Kuasa)..." required>
                <select name="category" class="select select-sm" style="width:auto">
                  <option value="WAJIB">Dok. Wajib</option>
                  <option value="KEPABEANAN">Kepabeanan</option>
                  <option value="SKA_FTA">SKA / FTA</option>
                  <option value="LARTAS">Lartas</option>
                  <option value="LOGISTIK">Logistik</option>
                </select>
                <label class="text-xs text-secondary" style="display:flex;align-items:center;gap:4px;white-space:nowrap;cursor:pointer">
                  <input type="checkbox" name="required" value="1" checked> Wajib
                </label>
                <button type="submit" class="btn btn-primary btn-sm">+ Tambah Dokumen</button>
              </form>
            </div>
          </div>

          <?php if (!empty($selected['notes'])): ?>
            <div class="notice notice-amber">
              <div>
                <div class="font-semibold text-xs" style="margin-bottom:2px">Catatan Project</div>
                <p class="text-xs"><?= e($selected['notes']) ?></p>
              </div>
            </div>
          <?php endif; ?>

          <!-- Quick Meta Strip -->
          <div class="form-grid-4" style="padding:12px 14px;border:1px solid var(--border-subtle);border-radius:var(--radius-md);background:var(--bg-subtle)">
            <div>
              <div class="text-xs text-muted">No. Aju (CEISA)</div>
              <div class="mono text-xs font-semibold truncate"><?= e($selected['no_aju'] ?: '—') ?></div>
            </div>
            <div>
              <div class="text-xs text-muted">Rute</div>
              <div class="text-xs font-semibold truncate"><?= e(trim(explode(',', (string) $selected['pol'])[0])) ?> → <?= e(trim(explode(',', (string) $selected['pod'])[0])) ?></div>
            </div>
            <div>
              <div class="text-xs text-muted">Nilai CIF</div>
              <div class="mono text-xs font-semibold"><?= e(Format::fx((float) $selected['cif_value'], $selected['currency'])) ?></div>
            </div>
            <div>
              <div class="text-xs text-muted">Est. Pungutan</div>
              <div class="mono text-xs font-semibold"><?= $selected['estimated_duty_idr'] > 0 ? e(Format::idr((int) $selected['estimated_duty_idr'])) : '—' ?></div>
            </div>
          </div>

          <div class="row-between" style="padding-top:4px">
            <span class="text-xs text-muted">Terakhir diperbarui: <?= e(Format::dateId($selected['updated_at'] ?? '')) ?></span>
            <form method="post" action="/" onsubmit="return confirm('Hapus project ini beserta seluruh checklist dokumen PIB-nya?')">
              <?= csrf_field() ?>
              <input type="hidden" name="action" value="delete_shipment">
              <input type="hidden" name="return_page" value="projects">
              <input type="hidden" name="id" value="<?= e($selected['id']) ?>">
              <button type="submit" class="btn btn-danger btn-sm">Hapus Project</button>
            </form>
          </div>
        </div>
      </section>
    <?php else: ?>
      <section class="surface empty-state">
        <p class="text-sm">Pilih atau buat project baru untuk mulai tracking kelengkapan dokumen PIB hingga closing.</p>
      </section>
    <?php endif; ?>
  </div>
</div>

<!-- Quick Create Project Modal -->
<div id="project-create-modal" class="overlay" style="display:none" data-dismissible role="dialog" aria-modal="true" aria-label="Buat Project Baru">
  <form class="modal" style="max-width:600px" method="post" action="/">
    <?= csrf_field() ?>
    <input type="hidden" name="action" value="save_shipment">
    <input type="hidden" name="return_page" value="projects">
    <input type="hidden" name="direction" value="import">
    <input type="hidden" name="status" value="DRAFT">
    <input type="hidden" name="lane" value="BELUM">

    <div class="modal-header">
      <div>
        <h2 class="surface-title" style="font-size:1.05rem">Buat Project Baru</h2>
        <p class="text-xs text-muted">Checklist dokumen kelengkapan PIB akan langsung dibuat otomatis.</p>
      </div>
      <button type="button" class="btn btn-ghost btn-icon" data-close-modal="project-create-modal" aria-label="Tutup">✕</button>
    </div>

    <div class="modal-body stack-md">
      <div class="field">
        <label class="field-label" for="new-prj-name">Nama Project *</label>
        <input id="new-prj-name" name="project_name" class="input" required placeholder="mis. Impor Mesin CNC Cikarang Batch 2">
      </div>

      <div class="form-grid-2">
        <div class="field">
          <label class="field-label" for="new-prj-imp">Importir / Klien *</label>
          <input id="new-prj-imp" name="importer_name" class="input" required placeholder="PT Nama Perusahaan">
        </div>
        <div class="field">
          <label class="field-label" for="new-prj-code">Kode Project (Opsional)</label>
          <input id="new-prj-code" name="project_code" class="input mono" placeholder="Otomatis jika dikosongkan">
        </div>
      </div>

      <div class="form-grid-3">
        <div class="field">
          <label class="field-label" for="new-prj-doc">Jenis Dokumen</label>
          <select id="new-prj-doc" name="doc_type" class="select">
            <?php foreach (Constants::DOC_TYPES as $dt): ?>
              <option value="<?= e($dt) ?>" <?= $dt === 'PIB 2.0' ? 'selected' : '' ?>><?= e($dt) ?></option>
            <?php endforeach; ?>
          </select>
        </div>
        <div class="field">
          <label class="field-label" for="new-prj-target">Target Closing</label>
          <input id="new-prj-target" name="target_closing_date" type="date" class="input" value="<?= e(Format::addDaysIso($today, 7)) ?>">
        </div>
        <div class="field">
          <label class="field-label" for="new-prj-pic">PIC</label>
          <input id="new-prj-pic" name="pic" class="input" value="<?= e($company['default_pic'] ?? '') ?>">
        </div>
      </div>

      <div class="field">
        <label class="field-label" for="new-prj-tpl">Template Kelengkapan Dokumen PIB</label>
        <select id="new-prj-tpl" name="template_id" class="select">
          <?php foreach (Constants::CHECKLIST_TEMPLATES as $tid => $tpl): ?>
            <option value="<?= e($tid) ?>"><?= e($tpl['name']) ?> (<?= count($tpl['items']) ?> dok)</option>
          <?php endforeach; ?>
        </select>
      </div>

      <div class="form-grid-2">
        <div class="field">
          <label class="field-label" for="new-prj-bl">No. B/L / AWB (Opsional)</label>
          <input id="new-prj-bl" name="bl_awb" class="input mono" placeholder="COSU6391827410">
        </div>
        <div class="field">
          <label class="field-label" for="new-prj-cnt">No. Kontainer (Opsional)</label>
          <input id="new-prj-cnt" name="container_no" class="input mono" placeholder="CSNU7482910">
        </div>
      </div>

      <div class="field">
        <label class="field-label" for="new-prj-notes">Catatan Awal</label>
        <textarea id="new-prj-notes" name="notes" class="textarea" placeholder="Target kedatangan kapal, kebutuhan Lartas/LS, dll."></textarea>
      </div>
    </div>

    <div class="modal-footer">
      <button type="button" class="btn btn-secondary" data-close-modal="project-create-modal">Batal</button>
      <button id="btn-submit-project" type="submit" class="btn btn-primary">Simpan &amp; Mulai Tracking</button>
    </div>
  </form>
</div>

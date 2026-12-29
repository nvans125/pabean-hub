<?php

declare(strict_types=1);

use PabeanHub\Domain\Format;

$navGroups = [
    'Operasional' => [
        ['overview', 'Ringkasan', '⊞'],
        ['projects', 'Tracking Project', '◪'],
        ['shipments', 'Shipment PIB/PEB', '◩'],
        ['checklist', 'Checklist & Lartas', '☑'],
    ],
    'Kalkulasi & Referensi' => [
        ['calculator', 'Kalkulator Bea & Pajak', '▤'],
        ['hscode', 'Referensi HS Code', '◫'],
        ['cbm', 'CBM & Kontainer', '◰'],
    ],
    'Master & Sistem' => [
        ['partners', 'Relasi & Importir', '◎'],
        ['quotation', 'Penawaran Jasa PPJK', '◧'],
        ['settings', 'Data & Pengaturan', '⚙'],
    ],
];
?>
<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title><?= e($pageTitle) ?> — Pabean Hub (PHP)</title>
  <meta name="description" content="Workspace Export-Import PHP & SQLite untuk PPJK & Importir Indonesia: Tracking Project hingga Closing, PIB/PEB Tracker, Kalkulator Bea Masuk & PDRI, Checklist Dokumen PIB & Lartas, Referensi HS Code, CBM Kontainer, dan Penawaran Jasa.">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/assets/css/tokens.css">
  <link rel="stylesheet" href="/assets/css/global.css">
  <link rel="stylesheet" href="/assets/css/components.css">
</head>
<body>
  <div class="app-shell">
    <div id="sidebar-backdrop" class="sidebar-backdrop" aria-hidden="true"></div>
    <aside id="app-sidebar" class="sidebar" aria-label="Navigasi utama">
      <div class="sidebar-brand">
        <div class="sidebar-brand-mark" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M3 8L12 3L21 8V16L12 21L3 16V8Z" stroke="#2DD4BF" stroke-width="1.9" stroke-linejoin="round"/>
            <path d="M3 8L12 13L21 8" stroke="#2DD4BF" stroke-width="1.7"/>
            <path d="M12 13V21" stroke="#2DD4BF" stroke-width="1.7"/>
          </svg>
        </div>
        <div>
          <div class="sidebar-brand-title">Pabean Hub</div>
          <div class="sidebar-brand-sub">PPJK &amp; Importir • PHP</div>
        </div>
      </div>

      <nav class="sidebar-nav">
        <?php foreach ($navGroups as $groupLabel => $items): ?>
          <div>
            <div class="nav-group-label"><?= e($groupLabel) ?></div>
            <div class="nav-list">
              <?php foreach ($items as [$slug, $label, $icon]): ?>
                <a id="nav-<?= e($slug) ?>" href="<?= e(page_url($slug)) ?>" class="nav-item <?= $page === $slug ? 'active' : '' ?>" style="text-decoration:none">
                  <span class="nav-icon" aria-hidden="true" style="width:16px;text-align:center;font-size:0.9rem"><?= $icon ?></span>
                  <span><?= e($label) ?></span>
                  <?php if ($slug === 'projects' && count($activeShipments) > 0): ?>
                    <span class="nav-badge <?= $criticalCount > 0 ? 'alert' : '' ?>"><?= count($activeShipments) ?></span>
                  <?php endif; ?>
                </a>
              <?php endforeach; ?>
            </div>
          </div>
        <?php endforeach; ?>
      </nav>

      <div class="sidebar-footer">
        <div class="sidebar-footer-row">
          <span>Kurs NDPBM Acuan</span>
          <span class="text-xs">SQLite</span>
        </div>
        <div class="sidebar-footer-row"><span>USD</span><span class="sidebar-rate-pill">Rp <?= e(Format::number((float) ($ndpbmRates['USD'] ?? 15850))) ?></span></div>
        <div class="sidebar-footer-row"><span>EUR</span><span class="sidebar-rate-pill">Rp <?= e(Format::number((float) ($ndpbmRates['EUR'] ?? 17120))) ?></span></div>
        <div class="sidebar-footer-row"><span>CNY</span><span class="sidebar-rate-pill">Rp <?= e(Format::number((float) ($ndpbmRates['CNY'] ?? 2195))) ?></span></div>
      </div>
    </aside>

    <div class="main-area">
      <header class="topbar">
        <div class="topbar-left">
          <button id="mobile-menu-btn" type="button" class="mobile-menu-btn" aria-label="Buka menu navigasi">☰</button>
          <div class="topbar-breadcrumb">
            Pabean Hub <span style="margin:0 6px;opacity:.45">/</span>
            <strong style="color:var(--text-primary)"><?= e($pageTitle) ?></strong>
          </div>
        </div>
        <div class="topbar-right">
          <button id="btn-quick-search" type="button" class="search-trigger" aria-label="Pencarian cepat (Ctrl+K)">
            <span aria-hidden="true">⌕</span>
            <span class="search-trigger-text">Cari Project, Aju, B/L...</span>
            <kbd class="search-kbd">Ctrl K</kbd>
          </button>
        </div>
      </header>

      <main class="page-content">
        <?php require APP_ROOT . '/templates/pages/' . $page . '.php'; ?>
      </main>
    </div>
  </div>

  <?php if ($detailShipment !== null): ?>
    <?php require APP_ROOT . '/templates/partials/shipment_drawer.php'; ?>
  <?php endif; ?>

  <?php if ($showShipmentModal): ?>
    <?php require APP_ROOT . '/templates/partials/shipment_form_modal.php'; ?>
  <?php endif; ?>

  <!-- Ctrl+K Command Palette -->
  <div id="cmd-palette" class="overlay" style="display:none" data-dismissible role="dialog" aria-modal="true" aria-label="Pencarian cepat">
    <div class="cmd-modal">
      <div class="cmd-input-wrap">
        <span aria-hidden="true" style="color:#64768c">⌕</span>
        <input id="cmd-search-input" class="cmd-input" placeholder="Cari Nama Project, No. Aju, B/L, Kontainer, HS Code...">
        <button type="button" class="btn btn-ghost btn-icon" data-close-modal="cmd-palette" aria-label="Tutup">✕</button>
      </div>
      <div id="cmd-list" class="cmd-list">
        <?php foreach ($shipments as $s): ?>
          <a href="<?= e(page_url('projects', ['selected' => $s['id']])) ?>" class="cmd-item" style="text-decoration:none;color:inherit" data-search="<?= e(($s['project_name'] ?? '') . ' ' . ($s['project_code'] ?? '') . ' ' . $s['no_aju'] . ' ' . $s['bl_awb'] . ' ' . $s['container_no'] . ' ' . $s['importer_name'] . ' ' . $s['commodity'] . ' ' . $s['hs_code']) ?>">
            <span class="truncate"><strong><?= e(($s['project_name'] ?? '') !== '' ? $s['project_name'] : $s['importer_name']) ?></strong> — <?= e($s['importer_name']) ?></span>
            <span class="mono text-xs text-muted"><?= e(($s['project_code'] ?? '') ?: ($s['container_no'] ?: $s['bl_awb'])) ?></span>
          </a>
        <?php endforeach; ?>
        <?php foreach ($hsCodes as $h): ?>
          <a href="<?= e(page_url('calculator', ['hs' => $h['id']])) ?>" class="cmd-item" style="text-decoration:none;color:inherit" data-search="<?= e($h['code'] . ' ' . $h['description'] . ' ' . $h['category']) ?>">
            <span class="truncate"><span class="mono font-semibold"><?= e($h['code']) ?></span> — <?= e($h['description']) ?></span>
            <span class="badge badge-teal">Hitung</span>
          </a>
        <?php endforeach; ?>
        <?php foreach ($partners as $p): ?>
          <a href="<?= e(page_url('partners')) ?>" class="cmd-item" style="text-decoration:none;color:inherit" data-search="<?= e($p['name'] . ' ' . $p['pic'] . ' ' . $p['city'] . ' ' . $p['npwp']) ?>">
            <span class="truncate"><strong><?= e($p['name']) ?></strong> • <?= e($p['city']) ?></span>
            <span class="badge badge-slate"><?= e($p['type']) ?></span>
          </a>
        <?php endforeach; ?>
      </div>
    </div>
  </div>

  <?php if ($flashes !== []): ?>
    <div id="toast-region" class="toast-region" role="status" aria-live="polite">
      <?php foreach ($flashes as $f): ?>
        <div class="toast" data-autohide style="<?= ($f['type'] ?? '') === 'error' ? 'background-color:var(--red-700)' : '' ?>">
          <span><?= e($f['message'] ?? '') ?></span>
        </div>
      <?php endforeach; ?>
    </div>
  <?php endif; ?>

  <script src="/assets/js/app.js"></script>
</body>
</html>

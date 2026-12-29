<?php

declare(strict_types=1);

$titles = [
    'overview' => 'Ringkasan Operasional',
    'projects' => 'Project Impor (Urutan s/d Closing)',
    'reminders' => 'Pusat Reminder',
    'rates' => 'Kurs Pajak Kemenkeu (Live)',
    'calculator' => 'Kalkulator Bea Masuk & PDRI',
    'hscode' => 'Referensi HS Code',
    'cbm' => 'CBM & Kontainer',
    'settings' => 'Data & Pengaturan',
];
$currentTitle = $titles[$page] ?? 'Pabean Hub';
$activeCompany = strtoupper((string) ($_GET['company'] ?? ''));
$usdRate = (float) ($ratesMap['USD'] ?? 0);
?>
<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="csrf-token" content="<?= e(csrf_token()) ?>">
  <title><?= e($currentTitle) ?> — Pabean Hub</title>
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="stylesheet" href="/assets/vendor/bootstrap/css/bootstrap.min.css">
  <link rel="stylesheet" href="/assets/vendor/bootstrap-icons/bootstrap-icons.min.css">
  <link rel="stylesheet" href="/assets/css/theme.css">
</head>
<body>
  <div id="sidebarBackdrop" class="sidebar-backdrop"></div>

  <aside id="appSidebar" class="app-sidebar">
    <div class="sidebar-brand">
      <div class="brand-mark">
        <i class="bi bi-box-seam text-info fs-5" style="color: #2dd4bf !important;"></i>
      </div>
      <div>
        <div class="fw-bold text-white lh-sm">Pabean Hub</div>
        <div class="text-white-50" style="font-size: 0.7rem;">Workspace Full Importir</div>
      </div>
    </div>

    <nav class="sidebar-nav">
      <div class="nav-section-label">Operasional Impor</div>
      <a href="<?= e(app_url('overview')) ?>" class="sidebar-link <?= $page === 'overview' ? 'active' : '' ?>">
        <i class="bi bi-speedometer2"></i>
        <span>Ringkasan</span>
      </a>
      <a href="<?= e(app_url('projects')) ?>" class="sidebar-link <?= $page === 'projects' && $activeCompany === '' ? 'active' : '' ?>">
        <i class="bi bi-kanban"></i>
        <span>Semua Project</span>
        <span class="badge bg-secondary ms-auto mono"><?= count(array_filter($projects, static fn($p) => ($p['stage'] ?? '') !== 'CLOSING')) ?></span>
      </a>
      <a href="<?= e(app_url('projects', ['company' => 'AA'])) ?>" class="sidebar-link sidebar-sublink <?= $page === 'projects' && $activeCompany === 'AA' ? 'active' : '' ?>">
        <i class="bi bi-building"></i>
        <span class="text-truncate">PT. Artha Adipersada</span>
      </a>
      <a href="<?= e(app_url('projects', ['company' => 'AMA'])) ?>" class="sidebar-link sidebar-sublink <?= $page === 'projects' && $activeCompany === 'AMA' ? 'active' : '' ?>">
        <i class="bi bi-building"></i>
        <span class="text-truncate">PT. Agro Mandiri Abadi</span>
      </a>
      <a href="<?= e(app_url('projects', ['company' => 'SIM'])) ?>" class="sidebar-link sidebar-sublink <?= $page === 'projects' && $activeCompany === 'SIM' ? 'active' : '' ?>">
        <i class="bi bi-building"></i>
        <span class="text-truncate">CV. Sarana Inti Maju</span>
      </a>
      <a href="<?= e(app_url('reminders')) ?>" class="sidebar-link <?= $page === 'reminders' ? 'active' : '' ?>">
        <i class="bi bi-bell"></i>
        <span>Pusat Reminder</span>
        <?php if ($reminders['total_count'] > 0): ?>
          <span class="badge <?= $reminders['critical_count'] > 0 ? 'text-bg-danger' : 'text-bg-warning' ?> ms-auto mono"><?= $reminders['total_count'] ?></span>
        <?php endif; ?>
      </a>

      <div class="nav-section-label mt-2">Kurs &amp; Kalkulasi</div>
      <a href="<?= e(app_url('rates')) ?>" class="sidebar-link <?= $page === 'rates' ? 'active' : '' ?>">
        <i class="bi bi-currency-exchange"></i>
        <span>Kurs Pajak (Live)</span>
      </a>
      <a href="<?= e(app_url('calculator')) ?>" class="sidebar-link <?= $page === 'calculator' ? 'active' : '' ?>">
        <i class="bi bi-calculator"></i>
        <span>Kalkulator Bea Masuk</span>
      </a>
      <a href="<?= e(app_url('hscode')) ?>" class="sidebar-link <?= $page === 'hscode' ? 'active' : '' ?>">
        <i class="bi bi-book"></i>
        <span>Referensi HS Code</span>
      </a>
      <a href="<?= e(app_url('cbm')) ?>" class="sidebar-link <?= $page === 'cbm' ? 'active' : '' ?>">
        <i class="bi bi-boxes"></i>
        <span>CBM &amp; Kontainer</span>
      </a>

      <div class="nav-section-label mt-2">Pengaturan</div>
      <a href="<?= e(app_url('settings')) ?>" class="sidebar-link <?= $page === 'settings' ? 'active' : '' ?>">
        <i class="bi bi-gear"></i>
        <span>Data &amp; Pengaturan</span>
      </a>
    </nav>

    <div class="sidebar-footer">
      <div class="d-flex justify-content-between align-items-center text-white-50">
        <span>Kurs Pajak USD</span>
        <span class="mono fw-semibold" style="color: #2dd4bf;">Rp <?= number_format($usdRate, 0, ',', '.') ?></span>
      </div>
      <?php if (!empty($settings['kurs_kmk'])): ?>
        <div class="text-white-50 mt-1 text-truncate" style="font-size: 0.67rem;" title="<?= e($settings['kurs_period'] ?? '') ?>">
          <?= e($settings['kurs_kmk']) ?>
        </div>
      <?php endif; ?>
    </div>
  </aside>

  <div class="app-main">
    <header class="app-topbar">
      <div class="d-flex align-items-center gap-2">
        <button type="button" id="btnMobileMenu" class="btn btn-sm btn-outline-secondary d-lg-none" aria-label="Menu">
          <i class="bi bi-list"></i>
        </button>
        <div class="small text-muted">
          Pabean Hub <span class="mx-1">/</span>
          <strong class="text-dark"><?= e($currentTitle) ?></strong>
        </div>
      </div>

      <div class="d-flex align-items-center gap-2">
        <a href="<?= e(app_url('rates')) ?>" class="badge rounded-pill text-bg-light border text-decoration-none text-dark d-none d-md-inline-flex align-items-center gap-1 py-2 px-3">
          <i class="bi bi-broadcast text-success"></i>
          <span>USD: <strong class="mono">Rp <?= number_format($usdRate, 0, ',', '.') ?></strong></span>
        </a>
        <?php if ($repo !== null): ?>
          <button type="button" class="btn btn-sm btn-navy" data-bs-toggle="modal" data-bs-target="#modalNewProject">
            <i class="bi bi-plus-lg me-1"></i>Project Baru
          </button>
        <?php endif; ?>
      </div>
    </header>

    <main class="app-content">
      <?php foreach ($flashes as $fl): ?>
        <div class="alert alert-<?= e($fl['type']) ?> alert-dismissible fade show py-2 px-3 small" role="alert">
          <?= e($fl['message']) ?>
          <button type="button" class="btn-close py-2" data-bs-dismiss="alert" aria-label="Tutup"></button>
        </div>
      <?php endforeach; ?>

      <?php if ($dbError !== null): ?>
        <div class="card-clean p-4 border-danger">
          <h4 class="text-danger mb-2"><i class="bi bi-database-exclamation me-2"></i>Koneksi MySQL Belum Siap</h4>
          <p class="mb-2">Pastikan service <strong>MySQL / MariaDB</strong> sudah berjalan dan database <code><?= e($config['db']['name']) ?></code> sudah dibuat.</p>
          <pre class="bg-light p-3 rounded small mono mb-3"><?= e($dbError) ?></pre>
          <p class="small text-muted mb-0">
            Salin <code>config/config.local.php.example</code> menjadi <code>config/config.local.php</code> untuk menyesuaikan <code>host</code>, <code>user</code>, dan <code>pass</code> MySQL Anda (Laragon/XAMPP/cPanel), lalu impor <code>database/schema.sql</code>.
          </p>
        </div>
      <?php else: ?>
        <?php require __DIR__ . '/pages/' . $page . '.php'; ?>
      <?php endif; ?>
    </main>
  </div>

  <?php if ($repo !== null): ?>
    <?php require __DIR__ . '/partials/project_modal.php'; ?>
  <?php endif; ?>

  <script id="companyRulesData" type="application/json"><?= $companyRulesJson ?></script>
  <script src="/assets/vendor/bootstrap/js/bootstrap.bundle.min.js"></script>
  <script src="/assets/js/app.js"></script>
</body>
</html>

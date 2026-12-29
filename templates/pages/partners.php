<?php

declare(strict_types=1);

use PabeanHub\Domain\Constants;

$filterType = get_str($_GET, 'type', 'ALL');
$q = get_str($_GET, 'q');

$filtered = array_values(array_filter($partners, static function (array $p) use ($filterType, $q): bool {
    if ($filterType !== 'ALL' && $p['type'] !== $filterType) {
        return false;
    }
    if ($q !== '') {
        $hay = strtolower(implode(' ', [$p['name'], $p['pic'], $p['city'], $p['country'], $p['npwp'], $p['nib'], $p['email']]));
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
      <h1 class="page-title">Direktori Relasi, Importir &amp; Vendor</h1>
      <p class="page-subtitle">Simpan data NPWP, NIB, status API/MITA/AEO, kontak supplier luar negeri, dan forwarder rekanan.</p>
    </div>
    <button type="button" class="btn btn-primary" data-edit-partner='{"type":"IMPORTIR","country":"Indonesia","api_type":"API-U","status_tag":"REGULER"}'>+ Tambah Relasi</button>
  </div>

  <section class="surface">
    <div class="toolbar">
      <div class="tabs">
        <?php foreach (['ALL' => 'Semua (' . count($partners) . ')', 'IMPORTIR' => 'Importir', 'SUPPLIER' => 'Supplier', 'FORWARDER' => 'Forwarder'] as $tk => $tl): ?>
          <a href="<?= e(page_url('partners', ['type' => $tk, 'q' => $q])) ?>" class="tab-btn <?= $filterType === $tk ? 'active' : '' ?>" style="text-decoration:none"><?= e($tl) ?></a>
        <?php endforeach; ?>
      </div>
      <form method="get" action="/" class="row-gap">
        <input type="hidden" name="page" value="partners">
        <input type="hidden" name="type" value="<?= e($filterType) ?>">
        <div class="toolbar-search">
          <span class="toolbar-search-icon" aria-hidden="true">⌕</span>
          <input name="q" class="input input-sm" placeholder="Cari perusahaan, PIC, NPWP, NIB..." value="<?= e($q) ?>">
        </div>
        <button type="submit" class="btn btn-secondary btn-sm">Cari</button>
      </form>
    </div>

    <div class="table-wrap">
      <table class="table">
        <thead>
          <tr>
            <th>Perusahaan &amp; Tipe</th>
            <th>PIC &amp; Kontak</th>
            <th>Lokasi</th>
            <th>Legalitas (NPWP / NIB / API)</th>
            <th>Catatan</th>
            <th class="num">Aksi</th>
          </tr>
        </thead>
        <tbody>
          <?php if ($filtered === []): ?>
            <tr><td colSpan="6"><div class="empty-state">Tidak ada relasi ditemukan.</div></td></tr>
          <?php else: ?>
            <?php foreach ($filtered as $p): ?>
              <tr>
                <td style="max-width:240px">
                  <div class="font-semibold truncate"><?= e($p['name']) ?></div>
                  <div class="row-gap" style="gap:5px;margin-top:3px">
                    <span class="badge badge-slate" style="font-size:.66rem"><?= e(Constants::PARTNER_TYPE_LABELS[$p['type']] ?? $p['type']) ?></span>
                    <?php if (!empty($p['status_tag']) && $p['status_tag'] !== 'REGULER'): ?>
                      <span class="badge <?= in_array($p['status_tag'], ['MITA', 'AEO'], true) ? 'badge-blue' : 'badge-teal' ?>" style="font-size:.66rem"><?= e($p['status_tag']) ?></span>
                    <?php endif; ?>
                  </div>
                </td>
                <td>
                  <div class="text-sm font-medium"><?= e($p['pic'] ?: '—') ?></div>
                  <div class="text-xs text-muted"><?= e($p['phone']) ?></div>
                  <div class="text-xs text-muted"><?= e($p['email']) ?></div>
                </td>
                <td>
                  <div class="text-sm"><?= e($p['city']) ?></div>
                  <div class="text-xs text-muted"><?= e($p['country']) ?></div>
                </td>
                <td>
                  <?php if ($p['npwp'] !== ''): ?>
                    <button type="button" class="btn btn-ghost btn-sm mono" style="height:22px;padding:0 4px;font-size:.73rem" data-copy-text="<?= e($p['npwp']) ?>" data-copy-msg="NPWP disalin ke clipboard.">
                      <?= e($p['npwp']) ?>
                    </button>
                    <?php if ($p['nib'] !== ''): ?>
                      <div class="mono text-xs text-muted">NIB: <?= e($p['nib']) ?> <?= $p['api_type'] ? '• ' . e($p['api_type']) : '' ?></div>
                    <?php endif; ?>
                  <?php else: ?>
                    <span class="text-xs text-muted">—</span>
                  <?php endif; ?>
                </td>
                <td style="max-width:220px"><p class="text-xs text-muted"><?= e($p['notes'] ?: '—') ?></p></td>
                <td class="num">
                  <div class="row-gap" style="justify-content:flex-end;flex-wrap:nowrap">
                    <button type="button" class="btn btn-secondary btn-sm" data-edit-partner="<?= e(json_encode($p, JSON_UNESCAPED_UNICODE)) ?>">Edit</button>
                    <form method="post" action="/" onsubmit="return confirm('Hapus relasi ini?')">
                      <?= csrf_field() ?>
                      <input type="hidden" name="action" value="delete_partner">
                      <input type="hidden" name="id" value="<?= e($p['id']) ?>">
                      <button type="submit" class="btn btn-ghost btn-icon" aria-label="Hapus">✕</button>
                    </form>
                  </div>
                </td>
              </tr>
            <?php endforeach; ?>
          <?php endif; ?>
        </tbody>
      </table>
    </div>
  </section>
</div>

<div id="partner-modal" class="overlay" style="display:none" data-dismissible role="dialog" aria-modal="true">
  <form class="modal" style="max-width:600px" method="post" action="/">
    <?= csrf_field() ?>
    <input type="hidden" name="action" value="save_partner">
    <input id="prt-id" type="hidden" name="id" value="">
    <div class="modal-header">
      <h2 id="partner-modal-title" class="surface-title">Tambah Relasi Baru</h2>
      <button type="button" class="btn btn-ghost btn-icon" data-close-modal="partner-modal">✕</button>
    </div>
    <div class="modal-body stack-md">
      <div class="form-grid-2">
        <div class="field">
          <label class="field-label">Tipe Relasi</label>
          <select id="prt-type" name="type" class="select">
            <?php foreach (Constants::PARTNER_TYPE_LABELS as $k => $v): ?>
              <option value="<?= e($k) ?>"><?= e($v) ?></option>
            <?php endforeach; ?>
          </select>
        </div>
        <div class="field"><label class="field-label">Nama Perusahaan *</label><input id="prt-name" name="name" class="input" required></div>
      </div>
      <div class="form-grid-3">
        <div class="field"><label class="field-label">PIC</label><input id="prt-pic" name="pic" class="input"></div>
        <div class="field"><label class="field-label">No. Telp / WA</label><input id="prt-phone" name="phone" class="input"></div>
        <div class="field"><label class="field-label">Email</label><input id="prt-email" name="email" type="email" class="input"></div>
      </div>
      <div class="form-grid-2">
        <div class="field"><label class="field-label">Kota</label><input id="prt-city" name="city" class="input"></div>
        <div class="field"><label class="field-label">Negara</label><input id="prt-country" name="country" class="input" value="Indonesia"></div>
      </div>
      <div class="form-grid-2">
        <div class="field"><label class="field-label">NPWP</label><input id="prt-npwp" name="npwp" class="input mono"></div>
        <div class="field"><label class="field-label">NIB</label><input id="prt-nib" name="nib" class="input mono"></div>
      </div>
      <div class="form-grid-2">
        <div class="field">
          <label class="field-label">Jenis API</label>
          <select id="prt-api_type" name="api_type" class="select">
            <option value="API-U">API-U (Umum)</option>
            <option value="API-P">API-P (Produsen)</option>
            <option value="">Tidak Ada</option>
          </select>
        </div>
        <div class="field">
          <label class="field-label">Status Jalur / Prioritas</label>
          <select id="prt-status_tag" name="status_tag" class="select">
            <option value="REGULER">Reguler</option>
            <option value="PRIORITAS">Prioritas</option>
            <option value="MITA">MITA Kepabeanan</option>
            <option value="AEO">AEO</option>
          </select>
        </div>
      </div>
      <div class="field"><label class="field-label">Alamat</label><input id="prt-address" name="address" class="input"></div>
      <div class="field"><label class="field-label">Catatan</label><textarea id="prt-notes" name="notes" class="textarea"></textarea></div>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-secondary" data-close-modal="partner-modal">Batal</button>
      <button type="submit" class="btn btn-primary">Simpan</button>
    </div>
  </form>
</div>

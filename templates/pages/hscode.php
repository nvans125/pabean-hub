<?php

declare(strict_types=1);

$q = get_str($_GET, 'q');
$lartasOnly = !empty($_GET['lartas']);

$filtered = array_values(array_filter($hsCodes, static function (array $h) use ($q, $lartasOnly): bool {
    if ($lartasOnly && empty($h['is_lartas'])) {
        return false;
    }
    if ($q !== '') {
        $hay = strtolower($h['code'] . ' ' . $h['description'] . ' ' . $h['category'] . ' ' . $h['lartas_agencies'] . ' ' . $h['notes']);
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
      <h1 class="page-title">Referensi HS Code &amp; Lartas (BTKI)</h1>
      <p class="page-subtitle">Katalog contoh &amp; master HS Code internal perusahaan Anda. Klik &ldquo;Hitung&rdquo; untuk memuat tarif ke kalkulator.</p>
    </div>
    <button type="button" class="btn btn-primary" data-open-modal="hs-modal">+ Tambah HS Code</button>
  </div>

  <div class="notice notice-teal">
    <span>Data bawaan merupakan contoh umum untuk referensi kerja cepat. Selalu cek klasifikasi HS 8 digit, tarif BTKI 2022, dan ketentuan Lartas resmi di <strong>INSW (insw.go.id)</strong> atau CEISA.</span>
  </div>

  <section class="surface">
    <form method="get" action="/" class="toolbar">
      <input type="hidden" name="page" value="hscode">
      <div class="toolbar-search">
        <span class="toolbar-search-icon" aria-hidden="true">⌕</span>
        <input name="q" class="input input-sm" placeholder="Cari HS Code, komoditas, atau instansi Lartas..." value="<?= e($q) ?>">
      </div>
      <div class="row-gap">
        <label class="text-sm text-secondary" style="display:flex;align-items:center;gap:7px;cursor:pointer">
          <input type="checkbox" name="lartas" value="1" class="check-box" style="margin-top:0" <?= $lartasOnly ? 'checked' : '' ?> onchange="this.form.submit()">
          Hanya Barang Lartas
        </label>
        <button type="submit" class="btn btn-secondary btn-sm">Cari</button>
      </div>
    </form>

    <div class="table-wrap">
      <table class="table">
        <thead>
          <tr>
            <th>HS Code</th>
            <th>Uraian Barang &amp; Catatan</th>
            <th class="num">BM MFN</th>
            <th class="num">BM FTA</th>
            <th class="num">BMT</th>
            <th>Status Lartas</th>
            <th class="num">Aksi</th>
          </tr>
        </thead>
        <tbody>
          <?php if ($filtered === []): ?>
            <tr><td colSpan="7"><div class="empty-state">Tidak ada HS Code yang cocok.</div></td></tr>
          <?php else: ?>
            <?php foreach ($filtered as $h): ?>
              <tr>
                <td style="white-space:nowrap">
                  <div class="mono font-semibold"><?= e($h['code']) ?></div>
                  <div class="text-xs text-muted"><?= e($h['category']) ?></div>
                </td>
                <td style="max-width:340px">
                  <div class="font-medium text-sm"><?= e($h['description']) ?></div>
                  <?php if ($h['notes'] !== ''): ?><div class="text-xs text-muted" style="margin-top:2px"><?= e($h['notes']) ?></div><?php endif; ?>
                </td>
                <td class="num mono font-medium"><?= e($h['bm_mfn']) ?>%</td>
                <td class="num">
                  <div class="mono font-semibold" style="color:var(--teal-700)"><?= e($h['bm_fta']) ?>%</div>
                  <div class="text-xs text-muted"><?= e($h['fta_scheme']) ?></div>
                </td>
                <td class="num mono"><?= ((float) $h['bmt']) > 0 ? e($h['bmt']) . '%' : '—' ?></td>
                <td>
                  <?php if (!empty($h['is_lartas'])): ?>
                    <div class="stack-sm" style="gap:4px">
                      <span class="badge badge-red" style="width:fit-content">Lartas</span>
                      <span class="text-xs text-muted"><?= e($h['lartas_agencies']) ?></span>
                    </div>
                  <?php else: ?>
                    <span class="badge badge-green">Bebas Lartas</span>
                  <?php endif; ?>
                </td>
                <td class="num">
                  <div class="row-gap" style="justify-content:flex-end;flex-wrap:nowrap">
                    <a href="<?= e(page_url('calculator', ['hs' => $h['id']])) ?>" class="btn btn-secondary btn-sm" style="text-decoration:none">Hitung</a>
                    <?php if (!empty($h['is_custom'])): ?>
                      <form method="post" action="/">
                        <?= csrf_field() ?>
                        <input type="hidden" name="action" value="delete_hs">
                        <input type="hidden" name="id" value="<?= e($h['id']) ?>">
                        <button type="submit" class="btn btn-ghost btn-icon" aria-label="Hapus HS Code">✕</button>
                      </form>
                    <?php endif; ?>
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

<div id="hs-modal" class="overlay" style="display:none" data-dismissible role="dialog" aria-modal="true">
  <form class="modal" style="max-width:560px" method="post" action="/">
    <?= csrf_field() ?>
    <input type="hidden" name="action" value="save_hs">
    <div class="modal-header">
      <h2 class="surface-title">Tambah Master HS Code</h2>
      <button type="button" class="btn btn-ghost btn-icon" data-close-modal="hs-modal">✕</button>
    </div>
    <div class="modal-body stack-md">
      <div class="form-grid-2">
        <div class="field"><label class="field-label">Kode HS (8 digit) *</label><input name="code" class="input mono" required placeholder="8471.30.20"></div>
        <div class="field"><label class="field-label">Kategori</label><input name="category" class="input" placeholder="Mesin Industri"></div>
      </div>
      <div class="field"><label class="field-label">Uraian Barang *</label><input name="description" class="input" required></div>
      <div class="form-grid-4">
        <div class="field"><label class="field-label">BM MFN (%)</label><input name="bm_mfn" type="number" step="0.5" min="0" class="input mono" value="10"></div>
        <div class="field"><label class="field-label">BM FTA (%)</label><input name="bm_fta" type="number" step="0.5" min="0" class="input mono" value="0"></div>
        <div class="field"><label class="field-label">BMT (%)</label><input name="bmt" type="number" step="0.5" min="0" class="input mono" value="0"></div>
        <div class="field"><label class="field-label">Skema SKA</label><input name="fta_scheme" class="input" value="ACFTA (Form E)"></div>
      </div>
      <label style="display:flex;align-items:center;gap:8px;font-size:.83rem;cursor:pointer">
        <input type="checkbox" name="is_lartas" value="1" class="check-box" style="margin-top:0"> Termasuk barang Lartas
      </label>
      <div class="field"><label class="field-label">Instansi Pengawas (pisahkan koma)</label><input name="lartas_agencies" class="input" placeholder="Kemendag (PI/LS), BPOM (SKI)"></div>
      <div class="field"><label class="field-label">Catatan Internal</label><textarea name="notes" class="textarea"></textarea></div>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-secondary" data-close-modal="hs-modal">Batal</button>
      <button type="submit" class="btn btn-primary">Simpan HS Code</button>
    </div>
  </form>
</div>

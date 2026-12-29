<?php

declare(strict_types=1);

use PabeanHub\Domain\Format;
use PabeanHub\Domain\WhatsApp;

$qItems = $quotation['items'] ?? [];
$subtotal = 0;
$taxable = 0;
foreach ($qItems as $it) {
    $amt = (int) round(((float) ($it['qty'] ?? 0)) * ((float) ($it['unit_price_idr'] ?? 0)));
    $subtotal += $amt;
    if (!empty($it['taxable'])) {
        $taxable += $amt;
    }
}
$ppnJasa = !empty($quotation['apply_ppn_jasa']) ? (int) round($taxable * 0.11) : 0;
$grandTotal = $subtotal + $ppnJasa;
$waQuote = WhatsApp::quotationSummary($quotation, (string) ($company['name'] ?? 'PPJK'));
?>
<div class="stack-lg">
  <div class="page-header no-print" style="margin-bottom:0">
    <div>
      <h1 class="page-title">Penawaran &amp; Estimasi Jasa PPJK</h1>
      <p class="page-subtitle">Susun rincian biaya jasa kepabeanan, trucking, dan estimasi at-cost pelabuhan siap cetak PDF atau kirim WhatsApp.</p>
    </div>
    <div class="page-actions">
      <button type="button" class="btn btn-teal" data-copy-text="<?= e($waQuote) ?>" data-copy-msg="Ringkasan penawaran disalin (siap kirim WA).">Salin WA</button>
      <button type="button" class="btn btn-primary" onclick="window.print()">Cetak / Simpan PDF</button>
    </div>
  </div>

  <form method="post" action="/" class="stack-md no-print">
    <?= csrf_field() ?>
    <input type="hidden" name="action" value="save_quotation">

    <section class="surface surface-pad stack-md">
      <h2 class="surface-title">Informasi Dokumen &amp; Klien</h2>
      <div class="form-grid-3">
        <div class="field"><label class="field-label">No. Penawaran</label><input name="quote_no" class="input mono" value="<?= e($quotation['quote_no'] ?? '') ?>"></div>
        <div class="field"><label class="field-label">Tanggal</label><input name="date" type="date" class="input" value="<?= e($quotation['date'] ?? Format::todayIso()) ?>"></div>
        <div class="field"><label class="field-label">Masa Berlaku (hari)</label><input name="valid_days" type="number" min="1" class="input mono" value="<?= e($quotation['valid_days'] ?? 14) ?>"></div>
      </div>
      <div class="form-grid-2">
        <div class="field"><label class="field-label">Nama Klien / Importir</label><input name="client_name" class="input" value="<?= e($quotation['client_name'] ?? '') ?>"></div>
        <div class="field"><label class="field-label">PIC Klien</label><input name="client_pic" class="input" value="<?= e($quotation['client_pic'] ?? '') ?>"></div>
      </div>
      <div class="form-grid-3">
        <div class="field"><label class="field-label">Referensi (B/L / AWB)</label><input name="reference_no" class="input mono" value="<?= e($quotation['reference_no'] ?? '') ?>"></div>
        <div class="field"><label class="field-label">Rute</label><input name="route" class="input" value="<?= e($quotation['route'] ?? '') ?>"></div>
        <div class="field"><label class="field-label">Ukuran / Dokumen</label><input name="container_info" class="input" value="<?= e($quotation['container_info'] ?? '') ?>"></div>
      </div>
    </section>

    <section class="surface">
      <div class="surface-header">
        <h2 class="surface-title">Rincian Biaya (<?= count($qItems) ?> baris)</h2>
        <button id="btn-add-quote-row" type="button" class="btn btn-secondary btn-sm">+ Tambah Baris</button>
      </div>
      <div id="quote-items-list">
        <?php foreach ($qItems as $idx => $it): ?>
          <div class="item-editor-row quote-item-row">
            <div style="display:flex;gap:10px;align-items:end;flex-wrap:wrap">
              <div class="field" style="flex:2 1 260px"><label class="field-label">Deskripsi Biaya</label><input name="q_desc[]" class="input input-sm" value="<?= e($it['description']) ?>"></div>
              <div class="field" style="width:84px"><label class="field-label">Qty</label><input name="q_qty[]" type="number" min="1" class="input input-sm mono" value="<?= e($it['qty']) ?>"></div>
              <div class="field" style="width:120px"><label class="field-label">Satuan</label><input name="q_unit[]" class="input input-sm" value="<?= e($it['unit']) ?>"></div>
              <div class="field" style="width:155px"><label class="field-label">Tarif (IDR)</label><input name="q_price[]" type="number" min="0" step="50000" class="input input-sm mono" value="<?= e($it['unit_price_idr']) ?>"></div>
              <label class="text-xs text-secondary" style="display:flex;align-items:center;gap:6px;height:31px;white-space:nowrap;cursor:pointer">
                <input type="checkbox" name="q_taxable[]" value="<?= $idx ?>" class="check-box" style="margin-top:0" <?= !empty($it['taxable']) ? 'checked' : '' ?>> PPN
              </label>
              <button type="button" class="btn btn-ghost btn-icon" style="height:31px;width:31px" data-remove-row=".quote-item-row" aria-label="Hapus baris">✕</button>
            </div>
          </div>
        <?php endforeach; ?>
      </div>
      <div class="surface-body stack-sm" style="border-top:1px solid var(--border-subtle)">
        <label style="display:flex;align-items:center;gap:8px;font-size:.83rem;cursor:pointer">
          <input type="checkbox" name="apply_ppn_jasa" value="1" class="check-box" style="margin-top:0" <?= !empty($quotation['apply_ppn_jasa']) ? 'checked' : '' ?>>
          Terapkan PPN Jasa 11% untuk item kena pajak (tidak termasuk at-cost / reimburse)
        </label>
        <div class="field"><label class="field-label">Syarat &amp; Ketentuan</label><textarea name="notes" class="textarea"><?= e($quotation['notes'] ?? '') ?></textarea></div>
        <button type="submit" class="btn btn-primary" style="align-self:flex-start">Simpan &amp; Perbarui Pratinjau</button>
      </div>
    </section>
  </form>

  <!-- Printable Document Preview -->
  <article class="quote-paper print-sheet" style="width:100%;max-width:860px;margin:0 auto">
    <div class="row-between" style="align-items:flex-start;flex-wrap:wrap">
      <div>
        <h2 style="font-size:1.2rem;font-weight:700;color:var(--navy-900)"><?= e($company['name'] ?? '') ?></h2>
        <p class="text-xs text-muted"><?= e($company['tagline'] ?? '') ?></p>
        <p class="text-xs text-muted" style="margin-top:4px"><?= e($company['address'] ?? '') ?></p>
        <p class="text-xs text-muted mono">Izin PPJK: <?= e($company['ppjk_license'] ?? '') ?> • NPWP: <?= e($company['npwp'] ?? '') ?></p>
      </div>
      <div style="text-align:right">
        <div class="text-xs font-semibold" style="letter-spacing:.08em;color:var(--teal-700)">PENAWARAN BIAYA</div>
        <div class="mono text-sm font-semibold"><?= e($quotation['quote_no'] ?? '') ?></div>
        <div class="text-xs text-muted"><?= e(Format::dateId($quotation['date'] ?? '')) ?></div>
      </div>
    </div>

    <div class="quote-divider"></div>

    <div class="form-grid-2" style="margin-bottom:18px;font-size:.82rem;align-items:start">
      <div>
        <div class="text-xs text-muted">Ditujukan kepada</div>
        <div class="font-semibold"><?= e(($quotation['client_name'] ?? '') ?: '—') ?></div>
        <div class="text-xs text-secondary">u.p. <?= e(($quotation['client_pic'] ?? '') ?: '—') ?></div>
      </div>
      <div style="text-align:right">
        <div class="text-xs text-muted">Detail Shipment</div>
        <div class="font-semibold"><?= e($quotation['route'] ?? '') ?></div>
        <div class="text-xs text-secondary"><?= e($quotation['container_info'] ?? '') ?> • <?= e($quotation['reference_no'] ?? '') ?></div>
      </div>
    </div>

    <div class="table-wrap" style="margin-bottom:14px">
      <table class="table">
        <thead>
          <tr>
            <th>Uraian Biaya</th>
            <th class="num" style="white-space:nowrap">Qty</th>
            <th class="num" style="white-space:nowrap">Tarif</th>
            <th class="num" style="white-space:nowrap">Jumlah</th>
          </tr>
        </thead>
        <tbody>
          <?php foreach ($qItems as $it): ?>
            <?php $amt = (int) round(((float) $it['qty']) * ((float) $it['unit_price_idr'])); ?>
            <tr>
              <td>
                <div class="text-xs font-medium"><?= e($it['description']) ?></div>
                <?php if (empty($it['taxable'])): ?>
                  <div class="text-xs text-muted" style="font-size:.68rem">At-cost / Non-PPN Jasa</div>
                <?php endif; ?>
              </td>
              <td class="num text-xs mono" style="white-space:nowrap"><?= e($it['qty']) ?> <?= e($it['unit']) ?></td>
              <td class="num text-xs mono" style="white-space:nowrap"><?= e(Format::idr((int) $it['unit_price_idr'])) ?></td>
              <td class="num text-xs mono font-semibold" style="white-space:nowrap"><?= e(Format::idr($amt)) ?></td>
            </tr>
          <?php endforeach; ?>
        </tbody>
      </table>
    </div>

    <div style="margin-left:auto;max-width:320px">
      <div class="summary-row text-xs"><span class="text-secondary">Subtotal</span><span class="mono"><?= e(Format::idr($subtotal)) ?></span></div>
      <?php if (!empty($quotation['apply_ppn_jasa'])): ?>
        <div class="summary-row text-xs"><span class="text-secondary">PPN Jasa (11%)</span><span class="mono"><?= e(Format::idr($ppnJasa)) ?></span></div>
      <?php endif; ?>
      <div class="summary-row total"><span>Total Estimasi</span><span class="mono" style="color:var(--teal-700)"><?= e(Format::idr($grandTotal)) ?></span></div>
    </div>

    <div class="divider-line"></div>
    <div class="text-xs text-muted stack-sm" style="gap:4px">
      <p><?= e($quotation['notes'] ?? '') ?></p>
      <p><strong>Masa berlaku:</strong> <?= e($quotation['valid_days'] ?? 14) ?> hari sejak tanggal penawaran.</p>
      <p><strong>Pembayaran:</strong> <?= e($company['bank_info'] ?? '') ?></p>
      <p><strong>Kontak:</strong> <?= e($company['phone'] ?? '') ?> • <?= e($company['email'] ?? '') ?></p>
    </div>
  </article>
</div>

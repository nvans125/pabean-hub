<?php

declare(strict_types=1);

namespace PabeanHub\Domain;

final class WhatsApp
{
    public static function shipmentUpdate(array $s): string
    {
        $ft = Format::freeTimeStatus($s);
        $lane = Constants::LANE_LABELS[$s['lane'] ?? 'BELUM'] ?? 'Belum Tetap';
        $status = Constants::STATUS_LABELS[$s['status'] ?? 'DRAFT'] ?? 'Draft Dokumen';

        $lines = [
            "*UPDATE STATUS {$s['doc_type']} — {$s['importer_name']}*",
            !empty($s['project_name']) ? 'Project: *' . $s['project_name'] . '*' . (!empty($s['project_code']) ? " ({$s['project_code']})" : '') : '',
            'No. Aju: ' . (($s['no_aju'] ?? '') ?: '-'),
            'B/L / AWB: ' . (($s['bl_awb'] ?? '') ?: '-'),
            "Kontainer: " . (($s['container_no'] ?? '') ?: '-') . " ({$s['container_size']})",
            "Rute: {$s['pol']} → {$s['pod']}",
            "Komoditas: {$s['commodity']}",
            "Status: *{$status}*",
            "Jalur: {$lane}",
        ];
        $lines = array_values(array_filter($lines, static fn (string $l): bool => $l !== ''));
        if (!empty($s['nopen'])) {
            $lines[] = 'Nopen: ' . $s['nopen'] . ' (' . Format::dateId($s['nopen_date'] ?? '') . ')';
        }
        if (!empty($s['billing_code'])) {
            $lines[] = 'Kode Billing: ' . $s['billing_code'] . ' (' . (!empty($s['billing_paid']) ? 'Lunas' : 'Menunggu Pembayaran') . ')';
        }
        if (!empty($s['estimated_duty_idr'])) {
            $lines[] = 'Est. Pungutan: ' . Format::idr((int) $s['estimated_duty_idr']);
        }
        if ($ft['urgency'] !== 'NONE' && $ft['deadline_date'] !== '') {
            $lines[] = 'Batas Free Time: ' . Format::dateId($ft['deadline_date']) . " ({$ft['label']})";
        }
        if (!empty($s['sppb_npe_date'])) {
            $docLabel = ($s['direction'] ?? 'import') === 'import' ? 'SPPB' : 'NPE';
            $lines[] = "{$docLabel}: " . Format::dateId($s['sppb_npe_date']);
        }
        if (!empty($s['notes'])) {
            $lines[] = 'Catatan: ' . $s['notes'];
        }
        return implode("\n", $lines);
    }

    public static function missingDocs(array $s, array $checklist): string
    {
        $missing = array_values(array_filter($checklist, static fn (array $c): bool => empty($c['checked'])));
        $lines = [
            "Halo Tim *{$s['importer_name']}*,",
            '',
            "Mohon bantuan kelengkapan dokumen untuk pengajuan *{$s['doc_type']}* berikut:",
        ];
        if (!empty($s['project_name'])) {
            $lines[] = '• Project: *' . $s['project_name'] . '*';
        }
        $lines[] = '• B/L / AWB: ' . (($s['bl_awb'] ?? '') ?: '-');
        $lines[] = '• Kontainer: ' . (($s['container_no'] ?? '') ?: '-') . " ({$s['container_size']})";
        $lines[] = '• ETA: ' . Format::dateId($s['eta'] ?? '');
        $lines[] = '';
        if ($missing === []) {
            $lines[] = 'Seluruh dokumen pada checklist sudah lengkap. Terima kasih!';
        } else {
            $lines[] = 'Dokumen yang masih ditunggu:';
            foreach ($missing as $idx => $doc) {
                $tag = !empty($doc['required']) ? ' *(Wajib)*' : ' (Opsional/Sesuai Kondisi)';
                $lines[] = ($idx + 1) . '. ' . $doc['label'] . $tag;
            }
            $lines[] = '';
            $lines[] = 'Mohon dikirimkan segera agar proses draft & submit CEISA tidak tertunda. Terima kasih.';
        }
        return implode("\n", $lines);
    }

    public static function dutyEstimate(
        string $title,
        string $incoterm,
        string $currency,
        float $ndpbm,
        bool $useFta,
        array $result
    ): string {
        $active = $result['active_totals'];
        $lines = [
            '*ESTIMASI BEA MASUK, PDRI & LANDED COST*',
            $title !== '' ? "Ref: {$title}" : '',
            "Incoterm: {$incoterm} | Kurs NDPBM: " . Format::idr($ndpbm) . " / {$currency}",
            'Skema Tarif: ' . ($useFta ? 'Preferensi FTA / SKA' : 'Umum (MFN)'),
            '--------------------------------',
            'CIF Asing: ' . Format::fx($result['cif_foreign'], $currency),
            'CIF (IDR): ' . Format::idr($result['cif_idr']),
            'Bea Masuk (BM): ' . Format::idr($active['bm_idr']),
            $active['bmt_idr'] > 0 ? 'BMT: ' . Format::idr($active['bmt_idr']) : '',
            $active['cukai_idr'] > 0 ? 'Cukai: ' . Format::idr($active['cukai_idr']) : '',
            'Nilai Impor (DPP): ' . Format::idr($active['nilai_impor_idr']),
            'PPN Impor: ' . Format::idr($active['ppn_idr']),
            'PPh Pasal 22: ' . Format::idr($active['pph22_idr']),
            '*Total Billing DJBC: ' . Format::idr($active['total_billing_idr']) . '*',
            $result['local_charges_total_idr'] > 0 ? 'Biaya Lokal / Port: ' . Format::idr($result['local_charges_total_idr']) : '',
            '*Est. Total Landed Cost: ' . Format::idr($result['total_landed_cost_idr']) . '*',
            ($result['savings_idr'] > 0 && $useFta) ? 'Hemat dg SKA/FTA vs MFN: ' . Format::idr($result['savings_idr']) : '',
            '',
            '_Catatan: Estimasi belum final, wajib validasi HS Code & NDPBM mingguan terbaru di INSW/CEISA._',
        ];
        return implode("\n", array_filter($lines, static fn (string $l): bool => $l !== ''));
    }

    public static function quotationSummary(array $draft, string $companyName): string
    {
        $items = $draft['items'] ?? [];
        $subtotal = 0;
        $taxable = 0;
        foreach ($items as $item) {
            $amt = (int) round(((float) ($item['qty'] ?? 0)) * ((float) ($item['unit_price_idr'] ?? 0)));
            $subtotal += $amt;
            if (!empty($item['taxable'])) {
                $taxable += $amt;
            }
        }
        $ppn = !empty($draft['apply_ppn_jasa']) ? (int) round($taxable * 0.11) : 0;
        $grand = $subtotal + $ppn;

        $lines = [
            "*PENAWARAN BIAYA JASA PPJK — {$companyName}*",
            "No: {$draft['quote_no']} | Tgl: " . Format::dateId($draft['date'] ?? ''),
            "Kepada: {$draft['client_name']} (" . (($draft['client_pic'] ?? '') ?: '-') . ')',
            "Rute/Kontainer: {$draft['route']} • {$draft['container_info']}",
            '--------------------------------',
        ];
        foreach ($items as $item) {
            $amt = (int) round(((float) ($item['qty'] ?? 0)) * ((float) ($item['unit_price_idr'] ?? 0)));
            $lines[] = "• {$item['description']} ({$item['qty']} {$item['unit']}): " . Format::idr($amt);
        }
        $lines[] = '--------------------------------';
        $lines[] = 'Subtotal: ' . Format::idr($subtotal);
        if (!empty($draft['apply_ppn_jasa'])) {
            $lines[] = 'PPN Jasa (11%): ' . Format::idr($ppn);
        }
        $lines[] = '*Total Estimasi: ' . Format::idr($grand) . '*';
        $lines[] = "Berlaku: {$draft['valid_days']} hari sejak tanggal penawaran.";
        return implode("\n", $lines);
    }
}

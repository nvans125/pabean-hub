<?php

declare(strict_types=1);

namespace PabeanHub\Domain;

use DateTimeImmutable;

final class Format
{
    private const MONTHS_ID = [
        1 => 'Jan', 2 => 'Feb', 3 => 'Mar', 4 => 'Apr',
        5 => 'Mei', 6 => 'Jun', 7 => 'Jul', 8 => 'Agu',
        9 => 'Sep', 10 => 'Okt', 11 => 'Nov', 12 => 'Des',
    ];

    public static function idr(float|int $value): string
    {
        $rounded = (int) round($value);
        $prefix = $rounded < 0 ? '-Rp ' : 'Rp ';
        return $prefix . number_format(abs($rounded), 0, ',', '.');
    }

    public static function idrCompact(float|int $value): string
    {
        $abs = abs((float) $value);
        if ($abs >= 1_000_000_000) {
            return 'Rp ' . str_replace('.', ',', number_format($value / 1_000_000_000, 2, '.', '')) . ' M';
        }
        if ($abs >= 1_000_000) {
            return 'Rp ' . str_replace('.', ',', number_format($value / 1_000_000, 1, '.', '')) . ' jt';
        }
        return self::idr($value);
    }

    public static function fx(float|int $value, string $currency): string
    {
        if ($currency === 'IDR') {
            return self::idr($value);
        }
        $decimals = in_array($currency, ['JPY', 'KRW'], true) ? 0 : 2;
        return $currency . ' ' . number_format((float) $value, $decimals, ',', '.');
    }

    public static function number(float|int $value, int $decimals = 0): string
    {
        return number_format((float) $value, $decimals, ',', '.');
    }

    public static function dateId(?string $isoDate): string
    {
        if (!$isoDate) {
            return '—';
        }
        $dt = DateTimeImmutable::createFromFormat('Y-m-d', substr($isoDate, 0, 10));
        if (!$dt) {
            return $isoDate;
        }
        $m = (int) $dt->format('n');
        return $dt->format('d') . ' ' . (self::MONTHS_ID[$m] ?? $dt->format('M')) . ' ' . $dt->format('Y');
    }

    public static function todayIso(): string
    {
        return date('Y-m-d');
    }

    public static function addDaysIso(string $isoDate, int $days): string
    {
        $dt = DateTimeImmutable::createFromFormat('Y-m-d', substr($isoDate, 0, 10));
        if (!$dt) {
            return '';
        }
        $modifier = $days >= 0 ? "+{$days} days" : "{$days} days";
        return $dt->modify($modifier)->format('Y-m-d');
    }

    public static function freeTimeStatus(array $shipment, ?string $referenceDate = null): array
    {
        if (($shipment['status'] ?? '') === 'DONE' || ($shipment['direction'] ?? '') === 'export') {
            return ['deadline_date' => '', 'days_left' => 999, 'urgency' => 'NONE', 'label' => '—'];
        }
        $base = (string) (($shipment['discharge_date'] ?? '') ?: ($shipment['eta'] ?? ''));
        $freeDays = (int) ($shipment['free_time_days'] ?? 0);
        if ($base === '' || $freeDays <= 0) {
            return ['deadline_date' => '', 'days_left' => 999, 'urgency' => 'NONE', 'label' => 'Belum diset'];
        }
        $deadline = self::addDaysIso($base, $freeDays);
        $ref = DateTimeImmutable::createFromFormat('Y-m-d', substr($referenceDate ?: self::todayIso(), 0, 10));
        $end = DateTimeImmutable::createFromFormat('Y-m-d', $deadline);
        if (!$ref || !$end) {
            return ['deadline_date' => '', 'days_left' => 999, 'urgency' => 'NONE', 'label' => '—'];
        }
        $daysLeft = (int) $ref->diff($end)->format('%r%a');

        if ($daysLeft < 0) {
            return ['deadline_date' => $deadline, 'days_left' => $daysLeft, 'urgency' => 'OVERDUE', 'label' => 'Lewat ' . abs($daysLeft) . ' hr'];
        }
        if ($daysLeft === 0) {
            return ['deadline_date' => $deadline, 'days_left' => 0, 'urgency' => 'CRITICAL', 'label' => 'Hari ini'];
        }
        if ($daysLeft <= 2) {
            return ['deadline_date' => $deadline, 'days_left' => $daysLeft, 'urgency' => 'CRITICAL', 'label' => "Sisa {$daysLeft} hr"];
        }
        if ($daysLeft <= 5) {
            return ['deadline_date' => $deadline, 'days_left' => $daysLeft, 'urgency' => 'WARNING', 'label' => "Sisa {$daysLeft} hr"];
        }
        return ['deadline_date' => $deadline, 'days_left' => $daysLeft, 'urgency' => 'SAFE', 'label' => "Sisa {$daysLeft} hr"];
    }

    public static function checklistProgress(array $checklist): array
    {
        $total = count($checklist);
        if ($total === 0) {
            return ['done' => 0, 'total' => 0, 'pct' => 0, 'missing_required' => 0];
        }
        $done = 0;
        $missingReq = 0;
        foreach ($checklist as $item) {
            if (!empty($item['checked'])) {
                $done++;
            } elseif (!empty($item['required'])) {
                $missingReq++;
            }
        }
        return [
            'done' => $done,
            'total' => $total,
            'pct' => (int) round(($done / $total) * 100),
            'missing_required' => $missingReq,
        ];
    }

    public static function buildShipmentsCsv(array $shipments): string
    {
        $stream = fopen('php://temp', 'r+');
        fwrite($stream, "\xEF\xBB\xBF");
        fputcsv($stream, [
            'Kode Project', 'Nama Project', 'Arah', 'Jenis Dok', 'No. Aju', 'Nopen', 'Tgl Nopen', 'No. B/L / AWB',
            'No. Kontainer', 'Ukuran', 'Importir / Eksportir', 'Supplier / Buyer',
            'POL', 'POD', 'Incoterm', 'Komoditas', 'HS Code', 'Mata Uang',
            'Nilai CIF', 'Est. Pungutan (IDR)', 'Kode Billing', 'Status Billing',
            'Jalur', 'Status', 'ETA', 'Free Time (hari)', 'SPPB / NPE',
            'Target Closing', 'Tgl Closing', 'PIC', 'Catatan',
        ]);

        foreach ($shipments as $s) {
            fputcsv($stream, [
                $s['project_code'] ?? '',
                $s['project_name'] ?? '',
                ($s['direction'] ?? 'import') === 'import' ? 'IMPOR' : 'EKSPOR',
                $s['doc_type'] ?? '',
                "'" . ($s['no_aju'] ?? ''),
                $s['nopen'] ?? '',
                $s['nopen_date'] ?? '',
                $s['bl_awb'] ?? '',
                $s['container_no'] ?? '',
                $s['container_size'] ?? '',
                $s['importer_name'] ?? '',
                $s['counterparty_name'] ?? '',
                $s['pol'] ?? '',
                $s['pod'] ?? '',
                $s['incoterm'] ?? '',
                $s['commodity'] ?? '',
                "'" . ($s['hs_code'] ?? ''),
                $s['currency'] ?? 'USD',
                $s['cif_value'] ?? 0,
                $s['estimated_duty_idr'] ?? 0,
                "'" . ($s['billing_code'] ?? ''),
                !empty($s['billing_paid']) ? 'LUNAS' : 'BELUM BAYAR',
                $s['lane'] ?? 'BELUM',
                $s['status'] ?? 'DRAFT',
                $s['eta'] ?? '',
                $s['free_time_days'] ?? 0,
                $s['sppb_npe_date'] ?? '',
                $s['target_closing_date'] ?? '',
                $s['closed_at'] ?? '',
                $s['pic'] ?? '',
                $s['notes'] ?? '',
            ]);
        }

        rewind($stream);
        $csv = stream_get_contents($stream) ?: '';
        fclose($stream);
        return $csv;
    }
}

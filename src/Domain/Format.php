<?php

declare(strict_types=1);

namespace PabeanHub\Domain;

final class Format
{
    public static function idr(float $value): string
    {
        return 'Rp ' . number_format($value, 0, ',', '.');
    }

    public static function idrCompact(float $value): string
    {
        $abs = abs($value);
        if ($abs >= 1_000_000_000) {
            return 'Rp ' . number_format($value / 1_000_000_000, 2, ',', '.') . ' M';
        }
        if ($abs >= 1_000_000) {
            return 'Rp ' . number_format($value / 1_000_000, 1, ',', '.') . ' jt';
        }
        return self::idr($value);
    }

    public static function num(float $value, int $decimals = 2): string
    {
        return number_format($value, $decimals, ',', '.');
    }

    public static function fx(float $value, string $currency): string
    {
        $dec = in_array($currency, ['IDR', 'JPY', 'KRW'], true) ? 0 : 2;
        return $currency . ' ' . number_format($value, $dec, ',', '.');
    }

    public static function dateId(?string $iso): string
    {
        if (!$iso) {
            return '—';
        }
        $ts = strtotime(substr($iso, 0, 10));
        if ($ts === false) {
            return $iso;
        }
        $months = [
            1 => 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
            'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
        ];
        return date('d', $ts) . ' ' . ($months[(int) date('n', $ts)] ?? '') . ' ' . date('Y', $ts);
    }

    public static function daysDiff(?string $targetIso, ?string $refIso = null): ?int
    {
        if (!$targetIso) {
            return null;
        }
        $ref = new \DateTimeImmutable($refIso ?: date('Y-m-d'));
        $target = new \DateTimeImmutable(substr($targetIso, 0, 10));
        return (int) $ref->diff($target)->format('%r%a');
    }

    public static function docProgress(array $docs): array
    {
        $needed = array_values(array_filter(
            $docs,
            static fn(array $d): bool => (int) ($d['is_needed'] ?? 1) === 1
        ));
        $total = count($needed);
        $done = 0;
        $missingRequired = 0;
        $missingLabels = [];

        foreach ($needed as $d) {
            if ((int) ($d['is_checked'] ?? 0) === 1) {
                $done++;
            } elseif ((int) ($d['is_required'] ?? 1) === 1) {
                $missingRequired++;
                $missingLabels[] = (string) ($d['doc_label'] ?? $d['doc_code'] ?? 'Dokumen');
            }
        }

        $pct = $total > 0 ? (int) round(($done / $total) * 100) : 0;
        return [
            'total' => $total,
            'done' => $done,
            'missing_required' => $missingRequired,
            'missing_labels' => $missingLabels,
            'pct' => $pct,
        ];
    }

    public static function csvCell(string $raw): string
    {
        $escaped = str_replace('"', '""', $raw);
        if (str_contains($escaped, ',') || str_contains($escaped, '"') || str_contains($escaped, "\n")) {
            return '"' . $escaped . '"';
        }
        return $escaped;
    }

    public static function buildProjectsCsv(array $projects): string
    {
        $headers = [
            'Kode Project', 'Perusahaan', 'Nama Project', 'Opsi', 'Dokumen', 'BC 2.5', 'Status BC 2.5',
            'Tahap', 'Jalur', 'No. Aju', 'Nopen', 'No. B/L', 'Kontainer', 'Kapal',
            'Supplier', 'Komoditas', 'Valuta', 'Nilai CIF', 'Est. Pungutan (IDR)',
            'Kode Billing', 'Lunas', 'ETA Kapal', 'Target Closing', 'Tgl Closing',
            'Dok Lengkap', 'Dok Kurang', 'Catatan',
        ];
        $lines = [implode(',', array_map([self::class, 'csvCell'], $headers))];
        foreach ($projects as $p) {
            $prog = self::docProgress($p['documents'] ?? []);
            $row = [
                (string) ($p['project_code'] ?? ''),
                CompanyRules::companyName((string) ($p['company_code'] ?? '')),
                (string) ($p['project_name'] ?? ''),
                (string) ($p['option_code'] ?? ''),
                (string) ($p['doc_type'] ?? ''),
                ((int) ($p['has_bc25'] ?? 0) === 1) ? 'Ya' : 'Tidak',
                (string) ($p['bc25_status'] ?? ''),
                CompanyRules::stageShortLabel((string) ($p['company_code'] ?? ''), (string) ($p['stage'] ?? '')),
                (string) ($p['lane'] ?? ''),
                (string) ($p['no_aju'] ?? ''),
                (string) ($p['nopen'] ?? ''),
                (string) ($p['bl_number'] ?? ''),
                (string) ($p['container_no'] ?? ''),
                (string) ($p['vessel_name'] ?? ''),
                (string) ($p['supplier_name'] ?? ''),
                (string) ($p['commodity'] ?? ''),
                (string) ($p['currency'] ?? 'USD'),
                (string) ($p['cif_value'] ?? 0),
                (string) ($p['estimated_duty_idr'] ?? 0),
                (string) ($p['billing_code'] ?? ''),
                ((int) ($p['billing_paid'] ?? 0) === 1) ? 'Lunas' : 'Belum',
                (string) ($p['eta_date'] ?? ''),
                (string) ($p['target_closing_date'] ?? ''),
                (string) ($p['closed_at'] ?? ''),
                $prog['done'] . '/' . $prog['total'],
                implode('; ', $prog['missing_labels']),
                (string) ($p['notes'] ?? ''),
            ];
            $lines[] = implode(',', array_map([self::class, 'csvCell'], $row));
        }

        return "\xEF\xBB\xBF" . implode("\n", $lines);
    }
}

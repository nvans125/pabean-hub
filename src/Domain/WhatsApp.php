<?php

declare(strict_types=1);

namespace PabeanHub\Domain;

final class WhatsApp
{
    public static function projectSummary(array $project): string
    {
        $prog = Format::docProgress($project['documents'] ?? []);
        $company = CompanyRules::companyName((string) ($project['company_code'] ?? ''));
        $stage = CompanyRules::stageShortLabel((string) ($project['company_code'] ?? ''), (string) ($project['stage'] ?? ''));

        $lines = [
            "*UPDATE PROJECT IMPOR — {$company}*",
            'Kode: ' . ($project['project_code'] ?? '-'),
            'Project: ' . ($project['project_name'] ?? '-'),
            'Dokumen: ' . ($project['doc_type'] ?? '-') . (((int) ($project['has_bc25'] ?? 0) === 1) ? ' + BC 2.5 (' . ($project['bc25_status'] ?? 'BELUM') . ')' : ''),
            'Tahap: ' . $stage,
            'No. B/L: ' . ($project['bl_number'] ?: '-'),
            'Kontainer: ' . ($project['container_no'] ?: '-'),
            'ETA Kapal: ' . Format::dateId($project['eta_date'] ?? null),
            'Target Closing: ' . Format::dateId($project['target_closing_date'] ?? null),
            "Kelengkapan Dokumen: {$prog['done']}/{$prog['total']} ({$prog['pct']}%)",
        ];

        if ($prog['missing_required'] > 0) {
            $lines[] = 'Dokumen Kurang: ' . implode(', ', $prog['missing_labels']);
        }
        return implode("\n", $lines);
    }

    public static function missingDocsRequest(array $project): string
    {
        $prog = Format::docProgress($project['documents'] ?? []);
        $company = CompanyRules::companyName((string) ($project['company_code'] ?? ''));
        $lines = [
            "Halo, mohon bantuannya untuk melengkapi dokumen impor berikut:",
            "Perusahaan: *{$company}*",
            'Project: ' . ($project['project_name'] ?? '-'),
            'Jenis Dokumen: ' . ($project['doc_type'] ?? '-'),
            'No. B/L: ' . ($project['bl_number'] ?: '-'),
            'ETA Kapal: ' . Format::dateId($project['eta_date'] ?? null),
            '',
        ];
        if (empty($prog['missing_labels'])) {
            $lines[] = 'Saat ini seluruh dokumen wajib sudah lengkap.';
        } else {
            $lines[] = '*Daftar Dokumen yang Belum Ada:*';
            foreach ($prog['missing_labels'] as $idx => $label) {
                $lines[] = ($idx + 1) . ". {$label}";
            }
        }
        $lines[] = '';
        $lines[] = 'Terima kasih.';
        return implode("\n", $lines);
    }
}

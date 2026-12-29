<?php

declare(strict_types=1);

namespace PabeanHub\Domain;

final class ReminderService
{
    public static function buildReminders(array $projects, int $etaDaysWindow = 7, ?string $todayIso = null): array
    {
        $today = $todayIso ?: date('Y-m-d');
        $docIncomplete = [];
        $closingAlerts = [];
        $etaAlerts = [];

        foreach ($projects as $p) {
            $stage = (string) ($p['stage'] ?? 'PERSIAPAN');
            $isClosed = $stage === 'CLOSING';
            $prog = Format::docProgress($p['documents'] ?? []);
            $missingCount = $prog['missing_required'];
            $companyName = CompanyRules::companyName((string) ($p['company_code'] ?? ''));

            // 1. Reminder dokumen belum lengkap (untuk project aktif)
            if (!$isClosed && $missingCount > 0) {
                $docIncomplete[] = [
                    'project' => $p,
                    'company_name' => $companyName,
                    'severity' => in_array($stage, ['SUBMIT_BC', 'PROSES_LANJUT', 'BILLING_PERIKSA', 'SPPB_BONGKAR'], true) ? 'danger' : 'warning',
                    'missing_count' => $missingCount,
                    'missing_labels' => $prog['missing_labels'],
                    'progress' => $prog,
                    'message' => "{$missingCount} dokumen wajib belum lengkap: " . implode(', ', $prog['missing_labels']),
                ];
            }

            // 2. Reminder belum closing atau kurang dokumen saat closing
            if ($isClosed && $missingCount > 0) {
                $closingAlerts[] = [
                    'project' => $p,
                    'company_name' => $companyName,
                    'kind' => 'CLOSED_INCOMPLETE',
                    'severity' => 'danger',
                    'days_left' => null,
                    'message' => "Sudah berstatus Closing tetapi masih kurang {$missingCount} dokumen wajib (" . implode(', ', $prog['missing_labels']) . ').',
                ];
            } elseif (!$isClosed) {
                $targetDays = Format::daysDiff($p['target_closing_date'] ?? null, $today);
                $aaBc25Pending = ($p['company_code'] ?? '') === 'AA'
                    && (int) ($p['has_bc25'] ?? 0) === 1
                    && ($p['bc25_status'] ?? 'BELUM') !== 'SELESAI';

                if ($stage === 'SPPB_BONGKAR' && $missingCount > 0) {
                    $closingAlerts[] = [
                        'project' => $p,
                        'company_name' => $companyName,
                        'kind' => 'CLOSING_DOCS_MISSING',
                        'severity' => 'danger',
                        'days_left' => $targetDays,
                        'message' => "Siap Closing (SPPB/Keluar), namun masih kurang {$missingCount} dokumen wajib: " . implode(', ', $prog['missing_labels']),
                    ];
                } elseif ($targetDays !== null && $targetDays < 0) {
                    $closingAlerts[] = [
                        'project' => $p,
                        'company_name' => $companyName,
                        'kind' => 'OVERDUE_CLOSING',
                        'severity' => 'danger',
                        'days_left' => $targetDays,
                        'message' => 'Melewati target closing ' . abs($targetDays) . ' hari lalu (' . Format::dateId($p['target_closing_date']) . ').' . ($missingCount > 0 ? " Kurang {$missingCount} dok." : ''),
                    ];
                } elseif ($targetDays !== null && $targetDays <= 2) {
                    $closingAlerts[] = [
                        'project' => $p,
                        'company_name' => $companyName,
                        'kind' => 'DUE_SOON_CLOSING',
                        'severity' => 'warning',
                        'days_left' => $targetDays,
                        'message' => ($targetDays === 0 ? 'Target closing HARI INI' : "Target closing H-{$targetDays}") . ' (' . Format::dateId($p['target_closing_date']) . ').' . ($missingCount > 0 ? " Kurang {$missingCount} dok." : ''),
                    ];
                } elseif ($aaBc25Pending && $stage === 'SPPB_BONGKAR') {
                    $closingAlerts[] = [
                        'project' => $p,
                        'company_name' => $companyName,
                        'kind' => 'BC25_PENDING',
                        'severity' => 'warning',
                        'days_left' => $targetDays,
                        'message' => 'Proses lanjutan BC 2.5 (LS) belum ditandai Selesai sebelum closing.',
                    ];
                }
            }

            // 3. Reminder ETA / Kapal Datang (untuk project belum closing & belum dicatat tanggal bongkar/SPPB)
            if (!$isClosed && !empty($p['eta_date']) && empty($p['discharge_date'])) {
                $etaDays = Format::daysDiff($p['eta_date'], $today);
                if ($etaDays !== null && $etaDays <= $etaDaysWindow) {
                    if ($etaDays < 0) {
                        $severity = 'danger';
                        $etaLabel = 'ETA lewat ' . abs($etaDays) . ' hr';
                    } elseif ($etaDays === 0) {
                        $severity = 'danger';
                        $etaLabel = 'Kapal tiba HARI INI';
                    } elseif ($etaDays <= 2) {
                        $severity = 'warning';
                        $etaLabel = "ETA H-{$etaDays}";
                    } else {
                        $severity = 'info';
                        $etaLabel = "ETA H-{$etaDays}";
                    }
                    $etaAlerts[] = [
                        'project' => $p,
                        'company_name' => $companyName,
                        'days_left' => $etaDays,
                        'severity' => $severity,
                        'label' => $etaLabel,
                        'missing_count' => $missingCount,
                        'message' => $etaLabel . ' (' . Format::dateId($p['eta_date']) . ')'
                            . (!empty($p['vessel_name']) ? ' — ' . $p['vessel_name'] : '')
                            . ($missingCount > 0 ? " • {$missingCount} dok wajib belum siap!" : ' • Dokumen siap'),
                    ];
                }
            }
        }

        usort($etaAlerts, static fn(array $a, array $b): int => $a['days_left'] <=> $b['days_left']);
        usort($closingAlerts, static fn(array $a, array $b): int => ($a['severity'] === 'danger' ? 0 : 1) <=> ($b['severity'] === 'danger' ? 0 : 1));
        usort($docIncomplete, static fn(array $a, array $b): int => $b['missing_count'] <=> $a['missing_count']);

        return [
            'doc_incomplete' => $docIncomplete,
            'closing_alerts' => $closingAlerts,
            'eta_alerts' => $etaAlerts,
            'total_count' => count($docIncomplete) + count($closingAlerts) + count($etaAlerts),
            'critical_count' => count(array_filter(
                array_merge($docIncomplete, $closingAlerts, $etaAlerts),
                static fn(array $r): bool => ($r['severity'] ?? '') === 'danger'
            )),
        ];
    }
}

<?php

declare(strict_types=1);

use PabeanHub\Domain\Format;

function lane_badge(string $lane): string
{
    $labels = \PabeanHub\Domain\Constants::LANE_LABELS;
    $label = $labels[$lane] ?? 'Belum Tetap';
    $tone = match ($lane) {
        'HIJAU' => 'badge-green',
        'KUNING' => 'badge-amber',
        'MERAH' => 'badge-red',
        'MITA_AEO' => 'badge-blue',
        default => 'badge-slate',
    };
    return '<span class="badge ' . $tone . '"><span class="badge-dot" aria-hidden="true"></span>' . e($label) . '</span>';
}

function status_badge(string $status): string
{
    $labels = \PabeanHub\Domain\Constants::STATUS_LABELS;
    $label = $labels[$status] ?? 'Draft Dokumen';
    $tone = match ($status) {
        'DONE' => 'badge-green',
        'RELEASED' => 'badge-teal',
        'INSPECTION' => 'badge-red',
        'BILLING' => 'badge-amber',
        'SUBMITTED' => 'badge-blue',
        default => 'badge-slate',
    };
    return '<span class="badge ' . $tone . '">' . e($label) . '</span>';
}

function free_time_badge(array $shipment): string
{
    $ft = Format::freeTimeStatus($shipment);
    if ($ft['urgency'] === 'NONE') {
        return '<span class="text-muted text-xs">' . e($ft['label']) . '</span>';
    }
    $tone = match ($ft['urgency']) {
        'OVERDUE', 'CRITICAL' => 'badge-red',
        'WARNING' => 'badge-amber',
        default => 'badge-green',
    };
    return '<span class="badge ' . $tone . ' mono">' . e($ft['label']) . '</span>';
}

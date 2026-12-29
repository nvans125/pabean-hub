<?php

declare(strict_types=1);

namespace PabeanHub\Repositories;

use PDO;
use PabeanHub\Database;
use PabeanHub\Domain\Constants;
use PabeanHub\Domain\Format;

final class WorkspaceRepository
{
    private PDO $pdo;

    public function __construct(private readonly Database $db)
    {
        $this->pdo = $db->pdo();
    }

    public function getShipments(): array
    {
        $rows = $this->pdo->query('SELECT * FROM shipments ORDER BY updated_at DESC, created_at DESC, id DESC')->fetchAll();
        if ($rows === []) {
            return [];
        }
        $checkStmt = $this->pdo->query('SELECT * FROM checklist_items ORDER BY sort_order ASC, id ASC');
        $byShipment = [];
        foreach ($checkStmt->fetchAll() as $item) {
            $byShipment[$item['shipment_id']][] = $item;
        }
        foreach ($rows as &$row) {
            $row['checklist'] = $byShipment[$row['id']] ?? [];
        }
        return $rows;
    }

    public function getShipment(string $id): ?array
    {
        $stmt = $this->pdo->prepare('SELECT * FROM shipments WHERE id = ?');
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        if (!$row) {
            return null;
        }
        $cStmt = $this->pdo->prepare('SELECT * FROM checklist_items WHERE shipment_id = ? ORDER BY sort_order ASC, id ASC');
        $cStmt->execute([$id]);
        $row['checklist'] = $cStmt->fetchAll();
        return $row;
    }

    public function saveShipment(array $data, ?string $templateId = null): string
    {
        $today = Format::todayIso();
        $id = ($data['id'] ?? '') !== '' ? (string) $data['id'] : generate_id('shp');
        $exists = $this->shipmentExists($id);
        $projectCode = trim((string) ($data['project_code'] ?? ''));
        $projectName = trim((string) ($data['project_name'] ?? ''));
        $targetClosing = trim((string) ($data['target_closing_date'] ?? ''));
        $status = (string) ($data['status'] ?? 'DRAFT');
        $closedAt = $status === 'DONE'
            ? (trim((string) ($data['closed_at'] ?? '')) ?: $today)
            : '';

        if ($exists) {
            $stmt = $this->pdo->prepare(<<<'SQL'
                UPDATE shipments SET
                    project_code = ?, project_name = ?, target_closing_date = ?, closed_at = ?,
                    direction = ?, doc_type = ?, no_aju = ?, nopen = ?, nopen_date = ?,
                    bl_awb = ?, bl_date = ?, container_no = ?, container_size = ?, mode = ?,
                    vessel_flight = ?, importer_name = ?, counterparty_name = ?, country = ?,
                    pol = ?, pod = ?, incoterm = ?, commodity = ?, hs_code = ?,
                    currency = ?, cif_value = ?, estimated_duty_idr = ?, billing_code = ?, billing_paid = ?,
                    eta = ?, discharge_date = ?, free_time_days = ?, sppb_npe_date = ?,
                    lane = ?, status = ?, pic = ?, notes = ?, updated_at = ?
                WHERE id = ?
            SQL);
            $stmt->execute([
                $projectCode, $projectName, $targetClosing, $closedAt,
                $data['direction'], $data['doc_type'], $data['no_aju'], $data['nopen'], $data['nopen_date'],
                $data['bl_awb'], $data['bl_date'], strtoupper($data['container_no']), $data['container_size'], $data['mode'],
                $data['vessel_flight'], $data['importer_name'], $data['counterparty_name'], $data['country'],
                $data['pol'], $data['pod'], $data['incoterm'], $data['commodity'], $data['hs_code'],
                $data['currency'], $data['cif_value'], $data['estimated_duty_idr'], $data['billing_code'], $data['billing_paid'] ? 1 : 0,
                $data['eta'], $data['discharge_date'], $data['free_time_days'], $data['sppb_npe_date'],
                $data['lane'], $status, $data['pic'], $data['notes'], $today,
                $id,
            ]);
        } else {
            if ($projectCode === '') {
                $seq = (int) $this->pdo->query('SELECT COUNT(*) FROM shipments')->fetchColumn() + 101;
                $projectCode = 'PRJ-' . date('Y') . '-' . str_pad((string) $seq, 3, '0', STR_PAD_LEFT);
            }
            $stmt = $this->pdo->prepare(<<<'SQL'
                INSERT INTO shipments (
                    id, project_code, project_name, target_closing_date, closed_at,
                    direction, doc_type, no_aju, nopen, nopen_date,
                    bl_awb, bl_date, container_no, container_size, mode,
                    vessel_flight, importer_name, counterparty_name, country,
                    pol, pod, incoterm, commodity, hs_code,
                    currency, cif_value, estimated_duty_idr, billing_code, billing_paid,
                    eta, discharge_date, free_time_days, sppb_npe_date,
                    lane, status, pic, notes, created_at, updated_at
                ) VALUES (
                    ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?,
                    ?, ?, ?, ?
                )
            SQL);
            $stmt->execute([
                $id, $projectCode, $projectName, $targetClosing, $closedAt,
                $data['direction'], $data['doc_type'], $data['no_aju'], $data['nopen'], $data['nopen_date'],
                $data['bl_awb'], $data['bl_date'], strtoupper($data['container_no']), $data['container_size'], $data['mode'],
                $data['vessel_flight'], $data['importer_name'], $data['counterparty_name'], $data['country'],
                $data['pol'], $data['pod'], $data['incoterm'], $data['commodity'], $data['hs_code'],
                $data['currency'], $data['cif_value'], $data['estimated_duty_idr'], $data['billing_code'], $data['billing_paid'] ? 1 : 0,
                $data['eta'], $data['discharge_date'], $data['free_time_days'], $data['sppb_npe_date'],
                $data['lane'], $status, $data['pic'], $data['notes'], $today, $today,
            ]);

            $tplKey = $templateId && isset(Constants::CHECKLIST_TEMPLATES[$templateId])
                ? $templateId
                : ($data['direction'] === 'export' ? 'tpl-peb-ekspor' : 'tpl-bc20-umum');
            $tpl = Constants::CHECKLIST_TEMPLATES[$tplKey];
            $cStmt = $this->pdo->prepare('INSERT INTO checklist_items (id, shipment_id, label, category, required, checked, sort_order) VALUES (?, ?, ?, ?, ?, 0, ?)');
            foreach ($tpl['items'] as $idx => $item) {
                $cStmt->execute([generate_id('chk'), $id, $item['label'], $item['category'], $item['required'] ? 1 : 0, $idx]);
            }
        }

        return $id;
    }

    public function updateShipmentField(string $id, string $status, string $lane, bool $billingPaid): void
    {
        $today = Format::todayIso();
        $closedAt = $status === 'DONE' ? $today : '';
        $stmt = $this->pdo->prepare('UPDATE shipments SET status = ?, lane = ?, billing_paid = ?, closed_at = ?, updated_at = ? WHERE id = ?');
        $stmt->execute([$status, $lane, $billingPaid ? 1 : 0, $closedAt, $today, $id]);
    }

    public function setProjectClosing(string $id, bool $close): void
    {
        $today = Format::todayIso();
        if ($close) {
            $stmt = $this->pdo->prepare("UPDATE shipments SET status = 'DONE', closed_at = ?, updated_at = ? WHERE id = ?");
            $stmt->execute([$today, $today, $id]);
        } else {
            $stmt = $this->pdo->prepare("UPDATE shipments SET status = 'RELEASED', closed_at = '', updated_at = ? WHERE id = ?");
            $stmt->execute([$today, $id]);
        }
    }

    public function deleteShipment(string $id): void
    {
        $stmt = $this->pdo->prepare('DELETE FROM shipments WHERE id = ?');
        $stmt->execute([$id]);
    }

    public function toggleChecklistItem(string $itemId): ?array
    {
        $stmt = $this->pdo->prepare('UPDATE checklist_items SET checked = CASE WHEN checked = 1 THEN 0 ELSE 1 END WHERE id = ?');
        $stmt->execute([$itemId]);
        $get = $this->pdo->prepare('SELECT * FROM checklist_items WHERE id = ?');
        $get->execute([$itemId]);
        $row = $get->fetch();
        if (!$row) {
            return null;
        }
        $upd = $this->pdo->prepare('UPDATE shipments SET updated_at = ? WHERE id = ?');
        $upd->execute([Format::todayIso(), $row['shipment_id']]);
        return $row;
    }

    public function getChecklistProgressForShipment(string $shipmentId): array
    {
        $stmt = $this->pdo->prepare('SELECT * FROM checklist_items WHERE shipment_id = ? ORDER BY sort_order ASC, id ASC');
        $stmt->execute([$shipmentId]);
        return Format::checklistProgress($stmt->fetchAll());
    }

    public function addChecklistItem(string $shipmentId, string $label, bool $required, string $category = 'WAJIB'): string
    {
        $maxStmt = $this->pdo->prepare('SELECT COALESCE(MAX(sort_order), 0) FROM checklist_items WHERE shipment_id = ?');
        $maxStmt->execute([$shipmentId]);
        $maxOrder = (int) $maxStmt->fetchColumn();
        $id = generate_id('chk');
        $stmt = $this->pdo->prepare('INSERT INTO checklist_items (id, shipment_id, label, category, required, checked, sort_order) VALUES (?, ?, ?, ?, ?, 0, ?)');
        $stmt->execute([$id, $shipmentId, $label, $category, $required ? 1 : 0, $maxOrder + 1]);
        $upd = $this->pdo->prepare('UPDATE shipments SET updated_at = ? WHERE id = ?');
        $upd->execute([Format::todayIso(), $shipmentId]);
        return $id;
    }

    public function deleteChecklistItem(string $itemId): ?string
    {
        $get = $this->pdo->prepare('SELECT shipment_id FROM checklist_items WHERE id = ?');
        $get->execute([$itemId]);
        $sid = $get->fetchColumn();
        if (!is_string($sid)) {
            return null;
        }
        $del = $this->pdo->prepare('DELETE FROM checklist_items WHERE id = ?');
        $del->execute([$itemId]);
        return $sid;
    }

    public function getPartners(): array
    {
        return $this->pdo->query('SELECT * FROM partners ORDER BY type ASC, name ASC')->fetchAll();
    }

    public function savePartner(array $data): void
    {
        $id = ($data['id'] ?? '') !== '' ? (string) $data['id'] : generate_id('prt');
        $stmt = $this->pdo->prepare('SELECT COUNT(*) FROM partners WHERE id = ?');
        $stmt->execute([$id]);
        if ((int) $stmt->fetchColumn() > 0) {
            $u = $this->pdo->prepare('UPDATE partners SET type=?, name=?, pic=?, phone=?, email=?, country=?, city=?, npwp=?, nib=?, api_type=?, status_tag=?, address=?, notes=? WHERE id=?');
            $u->execute([$data['type'], $data['name'], $data['pic'], $data['phone'], $data['email'], $data['country'], $data['city'], $data['npwp'], $data['nib'], $data['api_type'], $data['status_tag'], $data['address'], $data['notes'], $id]);
        } else {
            $i = $this->pdo->prepare('INSERT INTO partners (id, type, name, pic, phone, email, country, city, npwp, nib, api_type, status_tag, address, notes) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
            $i->execute([$id, $data['type'], $data['name'], $data['pic'], $data['phone'], $data['email'], $data['country'], $data['city'], $data['npwp'], $data['nib'], $data['api_type'], $data['status_tag'], $data['address'], $data['notes']]);
        }
    }

    public function deletePartner(string $id): void
    {
        $stmt = $this->pdo->prepare('DELETE FROM partners WHERE id = ?');
        $stmt->execute([$id]);
    }

    public function getHsCodes(): array
    {
        return $this->pdo->query('SELECT * FROM hs_codes ORDER BY is_custom DESC, code ASC')->fetchAll();
    }

    public function getHsCode(string $id): ?array
    {
        $stmt = $this->pdo->prepare('SELECT * FROM hs_codes WHERE id = ?');
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public function saveHsCode(array $data): void
    {
        $id = generate_id('hs');
        $stmt = $this->pdo->prepare('INSERT INTO hs_codes (id, code, description, category, bm_mfn, bm_fta, fta_scheme, bmt, ppn, pph22_api, pph22_non_api, is_lartas, lartas_agencies, notes, is_custom) VALUES (?,?,?,?,?,?,?,?,11,2.5,7.5,?,?,?,1)');
        $stmt->execute([
            $id, $data['code'], $data['description'], $data['category'],
            $data['bm_mfn'], $data['bm_fta'], $data['fta_scheme'], $data['bmt'],
            $data['is_lartas'] ? 1 : 0, $data['lartas_agencies'], $data['notes'],
        ]);
    }

    public function deleteHsCode(string $id): void
    {
        $stmt = $this->pdo->prepare('DELETE FROM hs_codes WHERE id = ? AND is_custom = 1');
        $stmt->execute([$id]);
    }

    public function getSavedCalculations(): array
    {
        return $this->pdo->query('SELECT * FROM saved_calculations ORDER BY created_at DESC, rowid DESC LIMIT 15')->fetchAll();
    }

    public function addSavedCalculation(array $calc): void
    {
        $stmt = $this->pdo->prepare('INSERT INTO saved_calculations (id, title, created_at, currency, ndpbm, cif_foreign, total_billing_idr, total_landed_cost_idr, fta_applied, savings_idr) VALUES (?,?,?,?,?,?,?,?,?,?)');
        $stmt->execute([
            generate_id('calc'), $calc['title'], Format::todayIso(), $calc['currency'],
            $calc['ndpbm'], $calc['cif_foreign'], $calc['total_billing_idr'],
            $calc['total_landed_cost_idr'], $calc['fta_applied'] ? 1 : 0, $calc['savings_idr'],
        ]);
    }

    public function deleteSavedCalculation(string $id): void
    {
        $stmt = $this->pdo->prepare('DELETE FROM saved_calculations WHERE id = ?');
        $stmt->execute([$id]);
    }

    public function getSetting(string $key, array $default = []): array
    {
        $stmt = $this->pdo->prepare('SELECT setting_value FROM settings WHERE setting_key = ?');
        $stmt->execute([$key]);
        $raw = $stmt->fetchColumn();
        if (!is_string($raw) || $raw === '') {
            return $default;
        }
        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : $default;
    }

    public function setSetting(string $key, array $value): void
    {
        $stmt = $this->pdo->prepare('INSERT OR REPLACE INTO settings (setting_key, setting_value) VALUES (?, ?)');
        $stmt->execute([$key, json_encode($value, JSON_UNESCAPED_UNICODE)]);
    }

    public function exportBackup(): array
    {
        return [
            'version' => 1,
            'exported_at' => date(DATE_ATOM),
            'shipments' => $this->getShipments(),
            'partners' => $this->getPartners(),
            'hs_codes' => $this->getHsCodes(),
            'saved_calculations' => $this->getSavedCalculations(),
            'ndpbm_rates' => $this->getSetting('ndpbm_rates'),
            'company' => $this->getSetting('company'),
            'quotation' => $this->getSetting('quotation'),
        ];
    }

    public function importBackup(array $payload): bool
    {
        if (!isset($payload['shipments']) || !is_array($payload['shipments'])) {
            return false;
        }
        $this->pdo->beginTransaction();
        try {
            $this->pdo->exec('DELETE FROM checklist_items');
            $this->pdo->exec('DELETE FROM shipments');
            $this->pdo->exec('DELETE FROM partners');
            $this->pdo->exec('DELETE FROM hs_codes');
            $this->pdo->exec('DELETE FROM saved_calculations');

            $sStmt = $this->pdo->prepare(<<<'SQL'
                INSERT INTO shipments (
                    id, project_code, project_name, target_closing_date, closed_at,
                    direction, doc_type, no_aju, nopen, nopen_date, bl_awb, bl_date,
                    container_no, container_size, mode, vessel_flight, importer_name, counterparty_name,
                    country, pol, pod, incoterm, commodity, hs_code, packages, gross_weight_kg, cbm,
                    currency, cif_value, estimated_duty_idr, billing_code, billing_paid,
                    eta, discharge_date, free_time_days, sppb_npe_date, lane, status, pic, notes,
                    created_at, updated_at
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
            SQL);
            $cStmt = $this->pdo->prepare('INSERT INTO checklist_items (id, shipment_id, label, category, required, checked, sort_order) VALUES (?,?,?,?,?,?,?)');

            foreach ($payload['shipments'] as $s) {
                $sid = (string) ($s['id'] ?? generate_id('shp'));
                $sStmt->execute([
                    $sid, $s['project_code'] ?? '', $s['project_name'] ?? '',
                    $s['target_closing_date'] ?? '', $s['closed_at'] ?? '',
                    $s['direction'] ?? 'import', $s['doc_type'] ?? 'PIB 2.0', $s['no_aju'] ?? '',
                    $s['nopen'] ?? '', $s['nopen_date'] ?? '', $s['bl_awb'] ?? '', $s['bl_date'] ?? '',
                    $s['container_no'] ?? '', $s['container_size'] ?? '40HC', $s['mode'] ?? 'SEA_FCL',
                    $s['vessel_flight'] ?? '', $s['importer_name'] ?? 'Importir', $s['counterparty_name'] ?? '',
                    $s['country'] ?? '', $s['pol'] ?? '', $s['pod'] ?? '', $s['incoterm'] ?? 'FOB',
                    $s['commodity'] ?? '', $s['hs_code'] ?? '', (int) ($s['packages'] ?? 0),
                    (float) ($s['gross_weight_kg'] ?? 0), (float) ($s['cbm'] ?? 0),
                    $s['currency'] ?? 'USD', (float) ($s['cif_value'] ?? 0), (int) ($s['estimated_duty_idr'] ?? 0),
                    $s['billing_code'] ?? '', !empty($s['billing_paid']) ? 1 : 0,
                    $s['eta'] ?? '', $s['discharge_date'] ?? '', (int) ($s['free_time_days'] ?? 7),
                    $s['sppb_npe_date'] ?? '', $s['lane'] ?? 'BELUM', $s['status'] ?? 'DRAFT',
                    $s['pic'] ?? '', $s['notes'] ?? '', $s['created_at'] ?? Format::todayIso(),
                    $s['updated_at'] ?? Format::todayIso(),
                ]);
                foreach (($s['checklist'] ?? []) as $idx => $chk) {
                    $cStmt->execute([
                        (string) ($chk['id'] ?? generate_id('chk')), $sid, (string) ($chk['label'] ?? ''),
                        (string) ($chk['category'] ?? 'WAJIB'), !empty($chk['required']) ? 1 : 0,
                        !empty($chk['checked']) ? 1 : 0, $idx,
                    ]);
                }
            }

            if (is_array($payload['partners'] ?? null)) {
                $pStmt = $this->pdo->prepare('INSERT INTO partners (id, type, name, pic, phone, email, country, city, npwp, nib, api_type, status_tag, address, notes) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
                foreach ($payload['partners'] as $p) {
                    $pStmt->execute([
                        $p['id'] ?? generate_id('prt'), $p['type'] ?? 'IMPORTIR', $p['name'] ?? '',
                        $p['pic'] ?? '', $p['phone'] ?? '', $p['email'] ?? '', $p['country'] ?? '',
                        $p['city'] ?? '', $p['npwp'] ?? '', $p['nib'] ?? '', $p['api_type'] ?? '',
                        $p['status_tag'] ?? 'REGULER', $p['address'] ?? '', $p['notes'] ?? '',
                    ]);
                }
            }

            if (is_array($payload['hs_codes'] ?? null)) {
                $hStmt = $this->pdo->prepare('INSERT INTO hs_codes (id, code, description, category, bm_mfn, bm_fta, fta_scheme, bmt, ppn, pph22_api, pph22_non_api, is_lartas, lartas_agencies, notes, is_custom) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
                foreach ($payload['hs_codes'] as $h) {
                    $hStmt->execute([
                        $h['id'] ?? generate_id('hs'), $h['code'] ?? '', $h['description'] ?? '',
                        $h['category'] ?? 'Umum', (float) ($h['bm_mfn'] ?? 0), (float) ($h['bm_fta'] ?? 0),
                        $h['fta_scheme'] ?? '', (float) ($h['bmt'] ?? 0), (float) ($h['ppn'] ?? 11),
                        (float) ($h['pph22_api'] ?? 2.5), (float) ($h['pph22_non_api'] ?? 7.5),
                        !empty($h['is_lartas']) ? 1 : 0, $h['lartas_agencies'] ?? '', $h['notes'] ?? '',
                        !empty($h['is_custom']) ? 1 : 0,
                    ]);
                }
            }

            if (is_array($payload['ndpbm_rates'] ?? null)) {
                $this->setSetting('ndpbm_rates', $payload['ndpbm_rates']);
            }
            if (is_array($payload['company'] ?? null)) {
                $this->setSetting('company', $payload['company']);
            }
            if (is_array($payload['quotation'] ?? null)) {
                $this->setSetting('quotation', $payload['quotation']);
            }

            $this->pdo->commit();
            return true;
        } catch (\Throwable) {
            $this->pdo->rollBack();
            return false;
        }
    }

    public function resetToSeed(): void
    {
        $this->db->resetToSeed();
    }

    private function shipmentExists(string $id): bool
    {
        $stmt = $this->pdo->prepare('SELECT COUNT(*) FROM shipments WHERE id = ?');
        $stmt->execute([$id]);
        return (int) $stmt->fetchColumn() > 0;
    }
}

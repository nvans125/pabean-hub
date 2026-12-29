<?php

declare(strict_types=1);

namespace PabeanHub\Repositories;

use PabeanHub\Database;
use PabeanHub\Domain\CompanyRules;
use PabeanHub\Services\KursPajakService;
use PDO;

final class WorkspaceRepository
{
    public function __construct(private PDO $pdo)
    {
    }

    public function getCompanies(): array
    {
        return $this->pdo->query('SELECT * FROM companies ORDER BY sort_order ASC')->fetchAll();
    }

    public function getSettings(): array
    {
        $rows = $this->pdo->query('SELECT setting_key, setting_value FROM app_settings')->fetchAll();
        $out = [];
        foreach ($rows as $r) {
            $out[$r['setting_key']] = $r['setting_value'];
        }
        return $out;
    }

    public function setSetting(string $key, string $value): void
    {
        $stmt = $this->pdo->prepare(
            'INSERT INTO app_settings (setting_key, setting_value) VALUES (:k, :v)
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)'
        );
        $stmt->execute(['k' => $key, 'v' => $value]);
    }

    public function getAllProjects(?string $companyCode = null): array
    {
        if ($companyCode && isset(CompanyRules::companies()[$companyCode])) {
            $stmt = $this->pdo->prepare(
                'SELECT * FROM projects WHERE company_code = ? ORDER BY FIELD(stage, "CLOSING", "SPPB_BONGKAR", "BILLING_PERIKSA", "PROSES_LANJUT", "SUBMIT_BC", "PERSIAPAN") DESC, updated_at DESC, id DESC'
            );
            $stmt->execute([$companyCode]);
            $projects = $stmt->fetchAll();
        } else {
            $projects = $this->pdo->query(
                'SELECT * FROM projects ORDER BY FIELD(stage, "CLOSING", "SPPB_BONGKAR", "BILLING_PERIKSA", "PROSES_LANJUT", "SUBMIT_BC", "PERSIAPAN") DESC, updated_at DESC, id DESC'
            )->fetchAll();
        }

        if (empty($projects)) {
            return [];
        }

        $ids = array_map(static fn(array $p): int => (int) $p['id'], $projects);
        $placeholders = implode(',', array_fill(0, count($ids), '?'));
        $stmtDocs = $this->pdo->prepare(
            "SELECT * FROM project_documents WHERE project_id IN ({$placeholders}) ORDER BY sort_order ASC, id ASC"
        );
        $stmtDocs->execute($ids);
        $docsByProj = [];
        foreach ($stmtDocs->fetchAll() as $d) {
            $docsByProj[(int) $d['project_id']][] = $d;
        }

        foreach ($projects as &$p) {
            $p['documents'] = $docsByProj[(int) $p['id']] ?? [];
        }
        return $projects;
    }

    public function getProjectById(int $id): ?array
    {
        $stmt = $this->pdo->prepare('SELECT * FROM projects WHERE id = ?');
        $stmt->execute([$id]);
        $project = $stmt->fetch();
        if (!$project) {
            return null;
        }
        $stmtDocs = $this->pdo->prepare(
            'SELECT * FROM project_documents WHERE project_id = ? ORDER BY sort_order ASC, id ASC'
        );
        $stmtDocs->execute([$id]);
        $project['documents'] = $stmtDocs->fetchAll();
        return $project;
    }

    public function generateProjectCode(string $companyCode): string
    {
        $year = date('Y');
        $stmt = $this->pdo->prepare('SELECT COUNT(*) FROM projects WHERE company_code = ?');
        $stmt->execute([$companyCode]);
        $seq = (int) $stmt->fetchColumn() + 1;
        do {
            $code = sprintf('%s-%s-%03d', $companyCode, $year, $seq);
            $chk = $this->pdo->prepare('SELECT COUNT(*) FROM projects WHERE project_code = ?');
            $chk->execute([$code]);
            $exists = (int) $chk->fetchColumn() > 0;
            $seq++;
        } while ($exists);
        return $code;
    }

    public function createProject(array $data): int
    {
        $companyCode = (string) ($data['company_code'] ?? 'AMA');
        if (!isset(CompanyRules::companies()[$companyCode])) {
            throw new \InvalidArgumentException('Perusahaan tidak valid.');
        }

        $options = CompanyRules::options();
        $optionCode = (string) ($data['option_code'] ?? CompanyRules::defaultOptionForCompany($companyCode));
        if (!isset($options[$optionCode]) || $options[$optionCode]['company_code'] !== $companyCode) {
            $optionCode = CompanyRules::defaultOptionForCompany($companyCode);
        }
        $optSpec = $options[$optionCode];

        $projectName = trim((string) ($data['project_name'] ?? ''));
        if ($projectName === '') {
            throw new \InvalidArgumentException('Nama project wajib diisi.');
        }

        $projectCode = trim((string) ($data['project_code'] ?? ''));
        if ($projectCode === '') {
            $projectCode = $this->generateProjectCode($companyCode);
        }

        $hasBc25 = $companyCode === 'AA' && !empty($data['has_bc25']) ? 1 : 0;
        $simNeedsLartasDi = $companyCode === 'SIM' && !empty($data['needs_lartas_di']) ? 1 : 0;

        $this->pdo->beginTransaction();
        try {
            $stmt = $this->pdo->prepare(
                'INSERT INTO projects
                 (company_code, project_code, project_name, option_code, doc_type, has_bc25, bc25_no_aju, bc25_status,
                  no_aju, nopen, nopen_date, bl_number, container_no, container_size, vessel_name, supplier_name,
                  origin_country, pol, pod, incoterm, commodity, hs_code, currency, cif_value, estimated_duty_idr,
                  billing_code, billing_paid, eta_date, discharge_date, free_time_days, target_closing_date,
                  closed_at, lane, stage, notes)
                 VALUES
                 (:company_code, :project_code, :project_name, :option_code, :doc_type, :has_bc25, :bc25_no_aju, :bc25_status,
                  :no_aju, :nopen, :nopen_date, :bl_number, :container_no, :container_size, :vessel_name, :supplier_name,
                  :origin_country, :pol, :pod, :incoterm, :commodity, :hs_code, :currency, :cif_value, :estimated_duty_idr,
                  :billing_code, :billing_paid, :eta_date, :discharge_date, :free_time_days, :target_closing_date,
                  NULL, :lane, :stage, :notes)'
            );
            $stmt->execute([
                'company_code' => $companyCode,
                'project_code' => $projectCode,
                'project_name' => $projectName,
                'option_code' => $optionCode,
                'doc_type' => $optSpec['doc_type'],
                'has_bc25' => $hasBc25,
                'bc25_no_aju' => trim((string) ($data['bc25_no_aju'] ?? '')),
                'bc25_status' => $hasBc25 === 1 ? 'PROSES' : 'BELUM',
                'no_aju' => trim((string) ($data['no_aju'] ?? '')),
                'nopen' => trim((string) ($data['nopen'] ?? '')),
                'nopen_date' => self::nullDate($data['nopen_date'] ?? null),
                'bl_number' => trim((string) ($data['bl_number'] ?? '')),
                'container_no' => strtoupper(trim((string) ($data['container_no'] ?? ''))),
                'container_size' => self::enumOr($data['container_size'] ?? '40HC', ['20GP', '40GP', '40HC', 'LCL', 'AIR'], '40HC'),
                'vessel_name' => trim((string) ($data['vessel_name'] ?? '')),
                'supplier_name' => trim((string) ($data['supplier_name'] ?? '')),
                'origin_country' => trim((string) ($data['origin_country'] ?? '')),
                'pol' => trim((string) ($data['pol'] ?? '')),
                'pod' => trim((string) ($data['pod'] ?? 'Tanjung Priok, ID')) ?: 'Tanjung Priok, ID',
                'incoterm' => CompanyRules::normalizeIncotermForDoc($optSpec['doc_type'], (string) ($data['incoterm'] ?? 'FOB')),
                'commodity' => trim((string) ($data['commodity'] ?? '')) ?: $projectName,
                'hs_code' => trim((string) ($data['hs_code'] ?? '')),
                'currency' => strtoupper(trim((string) ($data['currency'] ?? 'USD'))) ?: 'USD',
                'cif_value' => max(0.0, (float) ($data['cif_value'] ?? 0)),
                'estimated_duty_idr' => max(0.0, (float) ($data['estimated_duty_idr'] ?? 0)),
                'billing_code' => trim((string) ($data['billing_code'] ?? '')),
                'billing_paid' => !empty($data['billing_paid']) ? 1 : 0,
                'eta_date' => self::nullDate($data['eta_date'] ?? null),
                'discharge_date' => self::nullDate($data['discharge_date'] ?? null),
                'free_time_days' => max(0, (int) ($data['free_time_days'] ?? 7)),
                'target_closing_date' => self::nullDate($data['target_closing_date'] ?? null),
                'lane' => CompanyRules::normalizeLaneForDoc($optSpec['doc_type'], (string) ($data['lane'] ?? 'BELUM')),
                'stage' => self::enumOr($data['stage'] ?? 'PERSIAPAN', CompanyRules::STAGE_ORDER, 'PERSIAPAN'),
                'notes' => trim((string) ($data['notes'] ?? '')),
            ]);

            $projectId = (int) $this->pdo->lastInsertId();
            $stmtDoc = $this->pdo->prepare(
                'INSERT INTO project_documents
                 (project_id, doc_group, doc_code, doc_label, is_required, is_needed, is_checked, is_auto_filled, doc_ref, checked_at, sort_order)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            foreach ($optSpec['docs'] as $idx => $doc) {
                $needed = (int) $doc['needed'];
                if ($companyCode === 'AA' && $doc['code'] === 'LS') {
                    $needed = $hasBc25;
                }
                if ($companyCode === 'SIM' && $doc['code'] === 'LARTAS_DI') {
                    $needed = $simNeedsLartasDi;
                }
                // SURAT KEPUTUSAN for PT. Artha Adipersada is ALWAYS automatically filled!
                $checked = ($companyCode === 'AA' && $doc['code'] === 'SURAT_KEPUTUSAN') ? 1 : (int) $doc['checked'];
                $auto = ($companyCode === 'AA' && $doc['code'] === 'SURAT_KEPUTUSAN') ? 1 : (int) $doc['auto'];
                $ref = ($companyCode === 'AA' && $doc['code'] === 'SURAT_KEPUTUSAN') ? trim((string) ($data['sk_ref'] ?? 'Otomatis')) : '';
                $stmtDoc->execute([
                    $projectId,
                    $doc['group'],
                    $doc['code'],
                    $doc['label'],
                    (int) $doc['required'],
                    $needed,
                    $checked,
                    $auto,
                    $ref,
                    $checked === 1 ? date('Y-m-d H:i:s') : null,
                    $idx + 1,
                ]);
            }

            $this->pdo->commit();
            return $projectId;
        } catch (\Throwable $e) {
            $this->pdo->rollBack();
            throw $e;
        }
    }

    public function updateProject(int $id, array $data): void
    {
        $existing = $this->getProjectById($id);
        if (!$existing) {
            throw new \RuntimeException('Project tidak ditemukan.');
        }

        $stage = self::enumOr($data['stage'] ?? $existing['stage'], CompanyRules::STAGE_ORDER, $existing['stage']);
        $closedAt = $stage === 'CLOSING'
            ? ($existing['closed_at'] ?: date('Y-m-d'))
            : null;

        $hasBc25 = $existing['company_code'] === 'AA'
            ? (isset($data['has_bc25']) ? (!empty($data['has_bc25']) ? 1 : 0) : (int) $existing['has_bc25'])
            : 0;
        $bc25Status = self::enumOr($data['bc25_status'] ?? $existing['bc25_status'], ['BELUM', 'PROSES', 'SELESAI'], $existing['bc25_status']);

        $stmt = $this->pdo->prepare(
            'UPDATE projects SET
               project_name = :project_name,
               has_bc25 = :has_bc25,
               bc25_no_aju = :bc25_no_aju,
               bc25_status = :bc25_status,
               no_aju = :no_aju,
               nopen = :nopen,
               nopen_date = :nopen_date,
               bl_number = :bl_number,
               container_no = :container_no,
               container_size = :container_size,
               vessel_name = :vessel_name,
               supplier_name = :supplier_name,
               origin_country = :origin_country,
               pol = :pol,
               pod = :pod,
               incoterm = :incoterm,
               commodity = :commodity,
               hs_code = :hs_code,
               currency = :currency,
               cif_value = :cif_value,
               estimated_duty_idr = :estimated_duty_idr,
               billing_code = :billing_code,
               billing_paid = :billing_paid,
               eta_date = :eta_date,
               discharge_date = :discharge_date,
               free_time_days = :free_time_days,
               target_closing_date = :target_closing_date,
               closed_at = :closed_at,
               lane = :lane,
               stage = :stage,
               notes = :notes
             WHERE id = :id'
        );
        $stmt->execute([
            'id' => $id,
            'project_name' => trim((string) ($data['project_name'] ?? $existing['project_name'])) ?: $existing['project_name'],
            'has_bc25' => $hasBc25,
            'bc25_no_aju' => trim((string) ($data['bc25_no_aju'] ?? $existing['bc25_no_aju'])),
            'bc25_status' => $bc25Status,
            'no_aju' => trim((string) ($data['no_aju'] ?? $existing['no_aju'])),
            'nopen' => trim((string) ($data['nopen'] ?? $existing['nopen'])),
            'nopen_date' => self::nullDate($data['nopen_date'] ?? $existing['nopen_date']),
            'bl_number' => trim((string) ($data['bl_number'] ?? $existing['bl_number'])),
            'container_no' => strtoupper(trim((string) ($data['container_no'] ?? $existing['container_no']))),
            'container_size' => self::enumOr($data['container_size'] ?? $existing['container_size'], ['20GP', '40GP', '40HC', 'LCL', 'AIR'], $existing['container_size']),
            'vessel_name' => trim((string) ($data['vessel_name'] ?? $existing['vessel_name'])),
            'supplier_name' => trim((string) ($data['supplier_name'] ?? $existing['supplier_name'])),
            'origin_country' => trim((string) ($data['origin_country'] ?? $existing['origin_country'])),
            'pol' => trim((string) ($data['pol'] ?? $existing['pol'])),
            'pod' => trim((string) ($data['pod'] ?? $existing['pod'])),
            'incoterm' => CompanyRules::normalizeIncotermForDoc((string) $existing['doc_type'], (string) ($data['incoterm'] ?? $existing['incoterm'])),
            'commodity' => trim((string) ($data['commodity'] ?? $existing['commodity'])),
            'hs_code' => trim((string) ($data['hs_code'] ?? $existing['hs_code'])),
            'currency' => strtoupper(trim((string) ($data['currency'] ?? $existing['currency']))) ?: 'USD',
            'cif_value' => max(0.0, (float) ($data['cif_value'] ?? $existing['cif_value'])),
            'estimated_duty_idr' => max(0.0, (float) ($data['estimated_duty_idr'] ?? $existing['estimated_duty_idr'])),
            'billing_code' => $existing['doc_type'] === 'BC 2.3'
                ? ''
                : trim((string) ($data['billing_code'] ?? $existing['billing_code'])),
            'billing_paid' => $existing['doc_type'] === 'BC 2.3'
                ? 0
                : (array_key_exists('billing_paid', $data) ? (!empty($data['billing_paid']) ? 1 : 0) : (int) $existing['billing_paid']),
            'eta_date' => self::nullDate($data['eta_date'] ?? $existing['eta_date']),
            'discharge_date' => self::nullDate($data['discharge_date'] ?? $existing['discharge_date']),
            'free_time_days' => max(0, (int) ($data['free_time_days'] ?? $existing['free_time_days'])),
            'target_closing_date' => self::nullDate($data['target_closing_date'] ?? $existing['target_closing_date']),
            'closed_at' => $closedAt,
            'lane' => CompanyRules::normalizeLaneForDoc((string) $existing['doc_type'], (string) ($data['lane'] ?? $existing['lane'])),
            'stage' => $stage,
            'notes' => trim((string) ($data['notes'] ?? $existing['notes'] ?? '')),
        ]);

        if ($existing['company_code'] === 'AA') {
            $stmtLs = $this->pdo->prepare(
                "UPDATE project_documents SET is_needed = ? WHERE project_id = ? AND doc_code = 'LS'"
            );
            $stmtLs->execute([$hasBc25, $id]);
        }
    }

    public function updateProjectStage(int $id, string $stage): void
    {
        $valid = self::enumOr($stage, CompanyRules::STAGE_ORDER, 'PERSIAPAN');
        $closedAt = $valid === 'CLOSING' ? date('Y-m-d') : null;
        $stmt = $this->pdo->prepare('UPDATE projects SET stage = ?, closed_at = ? WHERE id = ?');
        $stmt->execute([$valid, $closedAt, $id]);
    }

    public function updateBc25(int $projectId, int $hasBc25, string $noAju, string $status): void
    {
        $st = self::enumOr($status, ['BELUM', 'PROSES', 'SELESAI'], 'BELUM');
        if ($hasBc25 === 1 && $st === 'BELUM') {
            $st = 'PROSES';
        }
        $stmt = $this->pdo->prepare(
            'UPDATE projects SET has_bc25 = ?, bc25_no_aju = ?, bc25_status = ? WHERE id = ? AND company_code = "AA"'
        );
        $stmt->execute([$hasBc25, trim($noAju), $st, $projectId]);

        $stmtLs = $this->pdo->prepare(
            "UPDATE project_documents SET is_needed = ? WHERE project_id = ? AND doc_code = 'LS'"
        );
        $stmtLs->execute([$hasBc25, $projectId]);
    }

    public function deleteProject(int $id): void
    {
        $stmt = $this->pdo->prepare('DELETE FROM projects WHERE id = ?');
        $stmt->execute([$id]);
    }

    public function toggleDocument(int $docId, ?bool $force = null): ?array
    {
        $stmt = $this->pdo->prepare('SELECT * FROM project_documents WHERE id = ?');
        $stmt->execute([$docId]);
        $doc = $stmt->fetch();
        if (!$doc) {
            return null;
        }
        $next = $force !== null ? ($force ? 1 : 0) : ((int) $doc['is_checked'] === 1 ? 0 : 1);
        $upd = $this->pdo->prepare('UPDATE project_documents SET is_checked = ?, checked_at = ? WHERE id = ?');
        $upd->execute([$next, $next === 1 ? date('Y-m-d H:i:s') : null, $docId]);
        $this->pdo->prepare('UPDATE projects SET updated_at = NOW() WHERE id = ?')->execute([(int) $doc['project_id']]);
        return $this->getProjectById((int) $doc['project_id']);
    }

    public function toggleDocumentNeeded(int $docId, int $needed): ?array
    {
        $stmt = $this->pdo->prepare('SELECT * FROM project_documents WHERE id = ?');
        $stmt->execute([$docId]);
        $doc = $stmt->fetch();
        if (!$doc) {
            return null;
        }
        $flag = $needed === 1 ? 1 : 0;
        $upd = $this->pdo->prepare('UPDATE project_documents SET is_needed = ? WHERE id = ?');
        $upd->execute([$flag, $docId]);
        $this->pdo->prepare('UPDATE projects SET updated_at = NOW() WHERE id = ?')->execute([(int) $doc['project_id']]);
        return $this->getProjectById((int) $doc['project_id']);
    }

    public function updateDocumentRef(int $docId, string $ref): void
    {
        $stmt = $this->pdo->prepare('UPDATE project_documents SET doc_ref = ? WHERE id = ?');
        $stmt->execute([trim($ref), $docId]);
    }

    public function addCustomDocument(int $projectId, string $label, int $required = 1, string $group = 'TAMBAHAN'): void
    {
        $clean = trim($label);
        if ($clean === '') {
            return;
        }
        $validGroup = self::enumOr($group, ['UTAMA', 'BC25', 'TAMBAHAN'], 'TAMBAHAN');
        $stmtMax = $this->pdo->prepare('SELECT COALESCE(MAX(sort_order), 0) + 1 FROM project_documents WHERE project_id = ?');
        $stmtMax->execute([$projectId]);
        $nextOrder = (int) $stmtMax->fetchColumn();

        $stmt = $this->pdo->prepare(
            'INSERT INTO project_documents
             (project_id, doc_group, doc_code, doc_label, is_required, is_needed, is_checked, is_auto_filled, doc_ref, checked_at, sort_order)
             VALUES (?, ?, "CUSTOM", ?, ?, 1, 0, 0, "", NULL, ?)'
        );
        $stmt->execute([$projectId, $validGroup, $clean, $required === 1 ? 1 : 0, $nextOrder]);
    }

    public function deleteDocument(int $docId): void
    {
        $stmt = $this->pdo->prepare('DELETE FROM project_documents WHERE id = ? AND is_auto_filled = 0');
        $stmt->execute([$docId]);
    }

    // Exchange Rates (Live Kemenkeu Kurs Pajak)
    public function getExchangeRates(): array
    {
        return $this->pdo->query(
            'SELECT * FROM exchange_rates ORDER BY FIELD(currency_code, "USD", "EUR", "CNY", "SGD", "JPY", "KRW", "MYR", "AUD", "GBP", "HKD", "THB", "IDR"), currency_code ASC'
        )->fetchAll();
    }

    public function getRatesMap(): array
    {
        $rows = $this->getExchangeRates();
        $map = ['IDR' => 1.0];
        foreach ($rows as $r) {
            $map[$r['currency_code']] = (float) $r['rate_idr'];
        }
        return $map;
    }

    public function syncKursPajakIfStale(int $maxAgeHours = 6, bool $force = false, string $url = KursPajakService::DEFAULT_URL): array
    {
        $settings = $this->getSettings();
        $autoEnabled = ($settings['auto_sync_kurs'] ?? '1') === '1';
        $lastSync = (string) ($settings['kurs_last_sync'] ?? '');

        if (!$force) {
            if (!$autoEnabled) {
                return ['ok' => false, 'skipped' => true, 'message' => 'Auto-update kurs dinonaktifkan.'];
            }
            if ($lastSync !== '') {
                $elapsed = time() - (int) strtotime($lastSync);
                if ($elapsed >= 0 && $elapsed < $maxAgeHours * 3600) {
                    return ['ok' => true, 'skipped' => true, 'message' => 'Kurs Pajak masih segar.'];
                }
            }
        }

        $result = KursPajakService::fetchFromKemenkeu($url);
        if (empty($result['ok'])) {
            $err = (string) ($result['error'] ?? 'Gagal mengambil Kurs Pajak.');
            $this->setSetting('kurs_status', 'Gagal update: ' . $err);
            return ['ok' => false, 'skipped' => false, 'message' => $err];
        }

        $now = date('Y-m-d H:i:s');
        $stmt = $this->pdo->prepare(
            'INSERT INTO exchange_rates
             (currency_code, currency_name, rate_raw, unit, rate_idr, change_idr, kmk_number, effective_period, source, fetched_at)
             VALUES (:code, :name, :raw, :unit, :idr, :chg, :kmk, :period, :source, :fetched)
             ON DUPLICATE KEY UPDATE
               currency_name = VALUES(currency_name),
               rate_raw = VALUES(rate_raw),
               unit = VALUES(unit),
               rate_idr = VALUES(rate_idr),
               change_idr = VALUES(change_idr),
               kmk_number = VALUES(kmk_number),
               effective_period = VALUES(effective_period),
               source = VALUES(source),
               fetched_at = VALUES(fetched_at)'
        );
        foreach ($result['rates'] as $r) {
            $stmt->execute([
                'code' => $r['currency_code'],
                'name' => $r['currency_name'],
                'raw' => $r['rate_raw'],
                'unit' => $r['unit'],
                'idr' => $r['rate_idr'],
                'chg' => $r['change_idr'],
                'kmk' => $r['kmk_number'],
                'period' => $r['effective_period'],
                'source' => $r['source'],
                'fetched' => $now,
            ]);
        }

        $this->setSetting('kurs_last_sync', $now);
        $this->setSetting('kurs_kmk', (string) ($result['kmk_number'] ?? ''));
        $this->setSetting('kurs_period', (string) ($result['effective_period'] ?? ''));
        $this->setSetting('kurs_status', 'Tersinkron live dari Kemenkeu');

        return [
            'ok' => true,
            'skipped' => false,
            'count' => count($result['rates']),
            'kmk_number' => $result['kmk_number'],
            'effective_period' => $result['effective_period'],
            'message' => 'Kurs Pajak berhasil diperbarui (' . ($result['kmk_number'] ?: 'Kemenkeu') . ').',
        ];
    }

    public function updateManualRate(string $code, float $rateIdr): void
    {
        $c = strtoupper(trim($code));
        if ($c === '' || $rateIdr <= 0) {
            return;
        }
        $unit = $c === 'JPY' ? 100 : 1;
        $stmt = $this->pdo->prepare(
            'UPDATE exchange_rates SET rate_idr = ?, rate_raw = ?, source = "Input Manual", fetched_at = NOW() WHERE currency_code = ?'
        );
        $stmt->execute([$rateIdr, $rateIdr * $unit, $c]);
    }

    // HS Codes
    public function getHsCodes(): array
    {
        return $this->pdo->query('SELECT * FROM hs_codes ORDER BY code ASC')->fetchAll();
    }

    public function createHsCode(array $data): void
    {
        $code = trim((string) ($data['code'] ?? ''));
        $desc = trim((string) ($data['description'] ?? ''));
        if ($code === '' || $desc === '') {
            throw new \InvalidArgumentException('HS Code dan uraian barang wajib diisi.');
        }
        $stmt = $this->pdo->prepare(
            'INSERT INTO hs_codes
             (code, description, category, bm_mfn, bm_fta, fta_scheme, bmt, ppn, pph22_api, pph22_non_api, is_lartas, lartas_agencies, required_docs, notes, is_custom)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)'
        );
        $stmt->execute([
            $code,
            $desc,
            trim((string) ($data['category'] ?? 'Umum')) ?: 'Umum',
            max(0, (float) ($data['bm_mfn'] ?? 0)),
            max(0, (float) ($data['bm_fta'] ?? 0)),
            trim((string) ($data['fta_scheme'] ?? 'FTA')),
            max(0, (float) ($data['bmt'] ?? 0)),
            max(0, (float) ($data['ppn'] ?? 11)),
            max(0, (float) ($data['pph22_api'] ?? 2.5)),
            max(0, (float) ($data['pph22_non_api'] ?? 7.5)),
            !empty($data['is_lartas']) ? 1 : 0,
            trim((string) ($data['lartas_agencies'] ?? '')),
            trim((string) ($data['required_docs'] ?? 'BL, INVPL, ECOO')),
            trim((string) ($data['notes'] ?? '')),
        ]);
    }

    public function deleteHsCode(int $id): void
    {
        $this->pdo->prepare('DELETE FROM hs_codes WHERE id = ?')->execute([$id]);
    }

    // Duty calculations
    public function getCalculations(): array
    {
        return $this->pdo->query('SELECT * FROM duty_calculations ORDER BY created_at DESC, id DESC LIMIT 20')->fetchAll();
    }

    public function saveCalculation(array $data): void
    {
        $stmt = $this->pdo->prepare(
            'INSERT INTO duty_calculations
             (project_id, title, currency, ndpbm, cif_foreign, total_billing_idr, total_landed_cost_idr, fta_applied, savings_idr)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $projectId = !empty($data['project_id']) ? (int) $data['project_id'] : null;
        $stmt->execute([
            $projectId,
            trim((string) ($data['title'] ?? 'Simulasi Bea Masuk')),
            strtoupper(trim((string) ($data['currency'] ?? 'USD'))),
            (float) ($data['ndpbm'] ?? 0),
            (float) ($data['cif_foreign'] ?? 0),
            (float) ($data['total_billing_idr'] ?? 0),
            (float) ($data['total_landed_cost_idr'] ?? 0),
            !empty($data['fta_applied']) ? 1 : 0,
            (float) ($data['savings_idr'] ?? 0),
        ]);
    }

    public function deleteCalculation(int $id): void
    {
        $this->pdo->prepare('DELETE FROM duty_calculations WHERE id = ?')->execute([$id]);
    }

    // Backup & Reset
    public function exportBackupArray(): array
    {
        return [
            'version' => 2,
            'exported_at' => date('c'),
            'companies' => $this->getCompanies(),
            'projects' => $this->getAllProjects(),
            'exchange_rates' => $this->getExchangeRates(),
            'hs_codes' => $this->getHsCodes(),
            'duty_calculations' => $this->getCalculations(),
            'settings' => $this->getSettings(),
        ];
    }

    public function resetDemoProjects(): void
    {
        $this->pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
        $this->pdo->exec('TRUNCATE TABLE duty_calculations');
        $this->pdo->exec('TRUNCATE TABLE project_documents');
        $this->pdo->exec('TRUNCATE TABLE projects');
        $this->pdo->exec('SET FOREIGN_KEY_CHECKS = 1');
        Database::seedSampleProjects($this->pdo);
    }

    private static function nullDate(mixed $raw): ?string
    {
        $s = trim((string) ($raw ?? ''));
        if ($s === '' || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $s)) {
            return null;
        }
        return $s;
    }

    private static function enumOr(mixed $val, array $allowed, string $fallback): string
    {
        $s = trim((string) ($val ?? ''));
        return in_array($s, $allowed, true) ? $s : $fallback;
    }
}

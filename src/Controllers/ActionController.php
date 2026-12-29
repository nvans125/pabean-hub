<?php

declare(strict_types=1);

namespace PabeanHub\Controllers;

use PabeanHub\Domain\Constants;
use PabeanHub\Domain\CustomsMath;
use PabeanHub\Domain\Format;
use PabeanHub\Repositories\WorkspaceRepository;

final class ActionController
{
    public function __construct(private readonly WorkspaceRepository $repo)
    {
    }

    public function handleDownload(string $exportType): bool
    {
        if ($exportType === 'shipments_csv') {
            $csv = Format::buildShipmentsCsv($this->repo->getShipments());
            header('Content-Type: text/csv; charset=UTF-8');
            header('Content-Disposition: attachment; filename="pabean-hub-shipments-' . Format::todayIso() . '.csv"');
            echo $csv;
            return true;
        }
        if ($exportType === 'backup_json') {
            $json = json_encode($this->repo->exportBackup(), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
            header('Content-Type: application/json; charset=UTF-8');
            header('Content-Disposition: attachment; filename="pabean-hub-backup-' . Format::todayIso() . '.json"');
            echo $json ?: '{}';
            return true;
        }
        return false;
    }

    public function handlePost(): void
    {
        if (!verify_csrf()) {
            flash_set('Sesi tidak valid (CSRF check gagal). Silakan muat ulang halaman.', 'error');
            redirect(page_url('overview'));
        }

        $action = get_str($_POST, 'action');
        $returnPage = get_str($_POST, 'return_page', 'overview');

        switch ($action) {
            case 'save_shipment':
                $this->saveShipment($returnPage);
                break;
            case 'quick_update_shipment':
                $id = get_str($_POST, 'id');
                $status = get_str($_POST, 'status', 'DRAFT');
                $lane = get_str($_POST, 'lane', 'BELUM');
                if (!in_array($status, Constants::STATUS_ORDER, true)) {
                    $status = 'DRAFT';
                }
                if (!array_key_exists($lane, Constants::LANE_LABELS)) {
                    $lane = 'BELUM';
                }
                $billingPaid = !empty($_POST['billing_paid']);
                $this->repo->updateShipmentField($id, $status, $lane, $billingPaid);
                flash_set($status === 'DONE' ? 'Project ditandai Closing / Selesai.' : 'Status project / shipment diperbarui.');
                $params = $returnPage === 'projects' ? ['selected' => $id] : ['detail' => $id];
                redirect(page_url($returnPage, $params));
                break;
            case 'toggle_closing':
                $id = get_str($_POST, 'id');
                $close = get_str($_POST, 'close', '1') === '1';
                $this->repo->setProjectClosing($id, $close);
                flash_set($close ? 'Project berhasil ditutup (Closing / Selesai).' : 'Project dibuka kembali ke status berjalan.');
                $params = $returnPage === 'projects' ? ['selected' => $id, 'tab' => $close ? 'closed' : 'active'] : ['detail' => $id];
                redirect(page_url($returnPage, $params));
                break;
            case 'delete_shipment':
                $this->repo->deleteShipment(get_str($_POST, 'id'));
                flash_set('Project / shipment berhasil dihapus.');
                redirect(page_url($returnPage));
                break;
            case 'toggle_checklist':
                $updated = $this->repo->toggleChecklistItem(get_str($_POST, 'item_id'));
                $detailId = get_str($_POST, 'detail_id');
                if ($this->isJsonRequest()) {
                    header('Content-Type: application/json; charset=UTF-8');
                    $sid = (string) ($updated['shipment_id'] ?? $detailId);
                    $prog = $sid !== '' ? $this->repo->getChecklistProgressForShipment($sid) : null;
                    echo json_encode([
                        'ok' => $updated !== null,
                        'checked' => !empty($updated['checked']),
                        'progress' => $prog,
                    ]);
                    exit;
                }
                $params = in_array($returnPage, ['checklist', 'projects'], true) ? ['selected' => $detailId] : ['detail' => $detailId];
                redirect(page_url($returnPage, $params));
                break;
            case 'add_checklist_item':
                $shipmentId = get_str($_POST, 'shipment_id');
                $label = get_str($_POST, 'label');
                $category = get_str($_POST, 'category', 'WAJIB');
                if ($shipmentId !== '' && $label !== '') {
                    $this->repo->addChecklistItem($shipmentId, $label, !empty($_POST['required']), $category);
                    flash_set('Dokumen PIB ditambahkan ke checklist.');
                }
                $params = in_array($returnPage, ['checklist', 'projects'], true) ? ['selected' => $shipmentId] : ['detail' => $shipmentId];
                redirect(page_url($returnPage, $params));
                break;
            case 'delete_checklist_item':
                $sid = $this->repo->deleteChecklistItem(get_str($_POST, 'item_id'));
                $detailId = $sid ?: get_str($_POST, 'detail_id');
                flash_set('Item checklist dihapus.');
                $params = in_array($returnPage, ['checklist', 'projects'], true) ? ['selected' => $detailId] : ['detail' => $detailId];
                redirect(page_url($returnPage, $params));
                break;
            case 'save_partner':
                $name = get_str($_POST, 'name');
                if ($name === '') {
                    flash_set('Nama perusahaan wajib diisi.', 'error');
                    redirect(page_url('partners'));
                }
                $this->repo->savePartner([
                    'id' => get_str($_POST, 'id'),
                    'type' => get_str($_POST, 'type', 'IMPORTIR'),
                    'name' => $name,
                    'pic' => get_str($_POST, 'pic'),
                    'phone' => get_str($_POST, 'phone'),
                    'email' => get_str($_POST, 'email'),
                    'city' => get_str($_POST, 'city'),
                    'country' => get_str($_POST, 'country', 'Indonesia'),
                    'npwp' => get_str($_POST, 'npwp'),
                    'nib' => get_str($_POST, 'nib'),
                    'api_type' => get_str($_POST, 'api_type'),
                    'status_tag' => get_str($_POST, 'status_tag', 'REGULER'),
                    'address' => get_str($_POST, 'address'),
                    'notes' => get_str($_POST, 'notes'),
                ]);
                flash_set('Data relasi berhasil disimpan.');
                redirect(page_url('partners'));
                break;
            case 'delete_partner':
                $this->repo->deletePartner(get_str($_POST, 'id'));
                flash_set('Data relasi dihapus.');
                redirect(page_url('partners'));
                break;
            case 'save_hs':
                $code = get_str($_POST, 'code');
                $desc = get_str($_POST, 'description');
                if ($code !== '' && $desc !== '') {
                    $this->repo->saveHsCode([
                        'code' => $code,
                        'description' => $desc,
                        'category' => get_str($_POST, 'category', 'Umum'),
                        'bm_mfn' => get_float($_POST, 'bm_mfn'),
                        'bm_fta' => get_float($_POST, 'bm_fta'),
                        'fta_scheme' => get_str($_POST, 'fta_scheme', 'ACFTA'),
                        'bmt' => get_float($_POST, 'bmt'),
                        'is_lartas' => !empty($_POST['is_lartas']),
                        'lartas_agencies' => get_str($_POST, 'lartas_agencies'),
                        'notes' => get_str($_POST, 'notes'),
                    ]);
                    flash_set('Master HS Code berhasil ditambahkan.');
                }
                redirect(page_url('hscode'));
                break;
            case 'delete_hs':
                $this->repo->deleteHsCode(get_str($_POST, 'id'));
                flash_set('HS Code kustom dihapus.');
                redirect(page_url('hscode'));
                break;
            case 'save_calculation':
                $this->saveCalculation();
                break;
            case 'delete_calculation':
                $this->repo->deleteSavedCalculation(get_str($_POST, 'id'));
                flash_set('Riwayat kalkulasi dihapus.');
                redirect(page_url('calculator'));
                break;
            case 'save_quotation':
                $this->saveQuotation();
                break;
            case 'save_ndpbm':
                $rates = ['IDR' => 1.0];
                foreach (['USD', 'EUR', 'CNY', 'JPY', 'SGD', 'KRW'] as $cur) {
                    $rates[$cur] = max(0.0, get_float($_POST, 'rate_' . $cur, 1.0));
                }
                $this->repo->setSetting('ndpbm_rates', $rates);
                flash_set('Kurs NDPBM default diperbarui.');
                redirect(page_url('settings'));
                break;
            case 'save_company':
                $this->repo->setSetting('company', [
                    'name' => get_str($_POST, 'name'),
                    'tagline' => get_str($_POST, 'tagline'),
                    'ppjk_license' => get_str($_POST, 'ppjk_license'),
                    'npwp' => get_str($_POST, 'npwp'),
                    'address' => get_str($_POST, 'address'),
                    'phone' => get_str($_POST, 'phone'),
                    'email' => get_str($_POST, 'email'),
                    'bank_info' => get_str($_POST, 'bank_info'),
                    'default_pic' => get_str($_POST, 'default_pic'),
                ]);
                flash_set('Profil perusahaan berhasil disimpan.');
                redirect(page_url('settings'));
                break;
            case 'import_backup':
                $this->importBackup();
                break;
            case 'reset_seed':
                $this->repo->resetToSeed();
                flash_set('Database di-reset ke data contoh bawaan.');
                redirect(page_url('settings'));
                break;
            default:
                redirect(page_url('overview'));
        }
    }

    private function isJsonRequest(): bool
    {
        $accept = $_SERVER['HTTP_ACCEPT'] ?? '';
        $xhr = $_SERVER['HTTP_X_REQUESTED_WITH'] ?? '';
        return str_contains($accept, 'application/json') || strtolower($xhr) === 'xmlhttprequest';
    }

    private function saveShipment(string $returnPage): void
    {
        $projectName = get_str($_POST, 'project_name');
        $importer = get_str($_POST, 'importer_name');
        $commodity = get_str($_POST, 'commodity');
        if ($commodity === '' && $projectName !== '') {
            $commodity = $projectName;
        }
        if ($importer === '' && $projectName !== '') {
            $importer = 'Internal / Importir';
        }
        if ($importer === '' || $commodity === '') {
            flash_set('Nama Project atau Importir/Eksportir wajib diisi.', 'error');
            redirect(page_url($returnPage));
        }

        $size = get_str($_POST, 'container_size', '40HC');
        $mode = $size === 'AIR' ? 'AIR' : ($size === 'LCL' ? 'SEA_LCL' : 'SEA_FCL');

        $savedId = $this->repo->saveShipment([
            'id' => get_str($_POST, 'id'),
            'project_code' => get_str($_POST, 'project_code'),
            'project_name' => $projectName !== '' ? $projectName : $commodity,
            'target_closing_date' => get_str($_POST, 'target_closing_date'),
            'closed_at' => get_str($_POST, 'closed_at'),
            'direction' => get_str($_POST, 'direction', 'import') === 'export' ? 'export' : 'import',
            'doc_type' => get_str($_POST, 'doc_type', 'PIB 2.0'),
            'no_aju' => get_str($_POST, 'no_aju'),
            'nopen' => get_str($_POST, 'nopen'),
            'nopen_date' => get_str($_POST, 'nopen_date'),
            'bl_awb' => get_str($_POST, 'bl_awb'),
            'bl_date' => get_str($_POST, 'bl_date'),
            'container_no' => get_str($_POST, 'container_no'),
            'container_size' => $size,
            'mode' => $mode,
            'vessel_flight' => get_str($_POST, 'vessel_flight'),
            'importer_name' => $importer,
            'counterparty_name' => get_str($_POST, 'counterparty_name'),
            'country' => get_str($_POST, 'country'),
            'pol' => get_str($_POST, 'pol'),
            'pod' => get_str($_POST, 'pod'),
            'incoterm' => get_str($_POST, 'incoterm', 'FOB'),
            'commodity' => $commodity,
            'hs_code' => get_str($_POST, 'hs_code'),
            'currency' => get_str($_POST, 'currency', 'USD'),
            'cif_value' => get_float($_POST, 'cif_value'),
            'estimated_duty_idr' => get_int($_POST, 'estimated_duty_idr'),
            'billing_code' => get_str($_POST, 'billing_code'),
            'billing_paid' => !empty($_POST['billing_paid']),
            'eta' => get_str($_POST, 'eta'),
            'discharge_date' => get_str($_POST, 'discharge_date'),
            'free_time_days' => max(0, get_int($_POST, 'free_time_days', 7)),
            'sppb_npe_date' => get_str($_POST, 'sppb_npe_date'),
            'lane' => get_str($_POST, 'lane', 'BELUM'),
            'status' => get_str($_POST, 'status', 'DRAFT'),
            'pic' => get_str($_POST, 'pic'),
            'notes' => get_str($_POST, 'notes'),
        ], get_str($_POST, 'template_id'));

        flash_set(get_str($_POST, 'id') !== '' ? 'Perubahan project / shipment disimpan.' : 'Project baru ditambahkan lengkap dengan checklist dokumen PIB.');
        $params = $returnPage === 'projects' ? ['selected' => $savedId] : ['detail' => $savedId];
        redirect(page_url($returnPage, $params));
    }

    private function saveCalculation(): void
    {
        $items = [];
        $hsArr = $_POST['item_hs'] ?? [];
        $descArr = $_POST['item_desc'] ?? [];
        $valArr = $_POST['item_val'] ?? [];
        $mfnArr = $_POST['item_mfn'] ?? [];
        $ftaArr = $_POST['item_fta'] ?? [];
        $bmtArr = $_POST['item_bmt'] ?? [];

        if (is_array($valArr)) {
            foreach ($valArr as $i => $val) {
                $items[] = [
                    'hs_code' => (string) ($hsArr[$i] ?? ''),
                    'description' => (string) ($descArr[$i] ?? ''),
                    'goods_value' => (float) $val,
                    'bm_mfn_rate' => (float) ($mfnArr[$i] ?? 0),
                    'bm_fta_rate' => (float) ($ftaArr[$i] ?? 0),
                    'bmt_rate' => (float) ($bmtArr[$i] ?? 0),
                ];
            }
        }

        $localCharges = [];
        $lcLabels = $_POST['lc_label'] ?? [];
        $lcAmts = $_POST['lc_amount'] ?? [];
        if (is_array($lcAmts)) {
            foreach ($lcAmts as $i => $amt) {
                $localCharges[] = [
                    'label' => (string) ($lcLabels[$i] ?? 'Biaya'),
                    'amount_idr' => (float) $amt,
                ];
            }
        }

        $useFta = get_str($_POST, 'use_fta', '1') === '1';
        $result = CustomsMath::calculate([
            'incoterm' => get_str($_POST, 'incoterm', 'FOB'),
            'ndpbm' => get_float($_POST, 'ndpbm', 15850),
            'inland_origin' => get_float($_POST, 'inland_origin'),
            'freight' => get_float($_POST, 'freight'),
            'insurance' => get_float($_POST, 'insurance'),
            'auto_insurance' => !empty($_POST['auto_insurance']),
            'ppn_mode' => get_str($_POST, 'ppn_mode', 'DPP_NILAI_LAIN'),
            'pph22_mode' => get_str($_POST, 'pph22_mode', 'API_2_5'),
            'use_fta' => $useFta,
            'items' => $items,
            'local_charges' => $localCharges,
            'total_units' => max(1, get_int($_POST, 'total_units', 1)),
        ]);

        $title = get_str($_POST, 'title', 'Simulasi ' . Format::todayIso());
        $this->repo->addSavedCalculation([
            'title' => $title,
            'currency' => get_str($_POST, 'currency', 'USD'),
            'ndpbm' => get_float($_POST, 'ndpbm', 15850),
            'cif_foreign' => $result['cif_foreign'],
            'total_billing_idr' => $result['active_totals']['total_billing_idr'],
            'total_landed_cost_idr' => $result['total_landed_cost_idr'],
            'fta_applied' => $useFta,
            'savings_idr' => $result['savings_idr'],
        ]);

        flash_set('Hasil kalkulasi disimpan ke riwayat SQLite.');
        redirect(page_url('calculator'));
    }

    private function saveQuotation(): void
    {
        $items = [];
        $descs = $_POST['q_desc'] ?? [];
        $units = $_POST['q_unit'] ?? [];
        $qtys = $_POST['q_qty'] ?? [];
        $prices = $_POST['q_price'] ?? [];
        $taxableFlags = $_POST['q_taxable'] ?? [];

        if (is_array($descs)) {
            foreach ($descs as $i => $desc) {
                $d = trim((string) $desc);
                if ($d === '') {
                    continue;
                }
                $items[] = [
                    'description' => $d,
                    'unit' => trim((string) ($units[$i] ?? 'shipment')) ?: 'shipment',
                    'qty' => max(1, (int) ($qtys[$i] ?? 1)),
                    'unit_price_idr' => max(0, (int) round((float) ($prices[$i] ?? 0))),
                    'taxable' => in_array((string) $i, (array) $taxableFlags, true),
                ];
            }
        }

        $this->repo->setSetting('quotation', [
            'quote_no' => get_str($_POST, 'quote_no'),
            'date' => get_str($_POST, 'date', Format::todayIso()),
            'valid_days' => max(1, get_int($_POST, 'valid_days', 14)),
            'client_name' => get_str($_POST, 'client_name'),
            'client_pic' => get_str($_POST, 'client_pic'),
            'reference_no' => get_str($_POST, 'reference_no'),
            'route' => get_str($_POST, 'route'),
            'container_info' => get_str($_POST, 'container_info'),
            'apply_ppn_jasa' => !empty($_POST['apply_ppn_jasa']),
            'notes' => get_str($_POST, 'notes'),
            'items' => $items,
        ]);

        flash_set('Penawaran jasa PPJK disimpan ke database.');
        redirect(page_url('quotation'));
    }

    private function importBackup(): void
    {
        if (empty($_FILES['backup_file']['tmp_name']) || !is_uploaded_file($_FILES['backup_file']['tmp_name'])) {
            flash_set('Pilih file backup JSON terlebih dahulu.', 'error');
            redirect(page_url('settings'));
        }
        $raw = file_get_contents($_FILES['backup_file']['tmp_name']);
        $decoded = is_string($raw) ? json_decode($raw, true) : null;
        if (!is_array($decoded) || !$this->repo->importBackup($decoded)) {
            flash_set('Format file backup JSON tidak valid.', 'error');
            redirect(page_url('settings'));
        }
        flash_set('Backup JSON berhasil dipulihkan ke SQLite.');
        redirect(page_url('settings'));
    }
}

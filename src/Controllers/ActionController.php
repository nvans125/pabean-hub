<?php

declare(strict_types=1);

namespace PabeanHub\Controllers;

use PabeanHub\Domain\CustomsMath;
use PabeanHub\Domain\Format;
use PabeanHub\Repositories\WorkspaceRepository;

final class ActionController
{
    public function __construct(private WorkspaceRepository $repo, private array $config)
    {
    }

    public function handle(): void
    {
        $action = (string) ($_POST['action'] ?? '');
        $token = (string) ($_POST['_csrf'] ?? $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
        if (!verify_csrf($token)) {
            if (is_ajax_request()) {
                json_response(['ok' => false, 'message' => 'Token keamanan tidak valid. Muat ulang halaman.'], 403);
            }
            flash_set('danger', 'Token keamanan tidak valid. Silakan coba lagi.');
            redirect_to(app_url('overview'));
        }

        $returnUrl = (string) ($_POST['return_to'] ?? app_url('projects'));
        if (!str_starts_with($returnUrl, '/')) {
            $returnUrl = app_url('projects');
        }

        try {
            match ($action) {
                'create_project' => $this->createProject(),
                'update_project' => $this->updateProject($returnUrl),
                'update_stage' => $this->updateStage($returnUrl),
                'update_bc25' => $this->updateBc25($returnUrl),
                'delete_project' => $this->deleteProject(),
                'toggle_doc' => $this->toggleDoc($returnUrl),
                'toggle_doc_needed' => $this->toggleDocNeeded($returnUrl),
                'update_doc_ref' => $this->updateDocRef($returnUrl),
                'add_custom_doc' => $this->addCustomDoc($returnUrl),
                'delete_doc' => $this->deleteDoc($returnUrl),
                'sync_kurs' => $this->syncKurs($returnUrl),
                'update_manual_rate' => $this->updateManualRate(),
                'save_calculation' => $this->saveCalculation(),
                'delete_calculation' => $this->deleteCalculation(),
                'create_hs' => $this->createHs(),
                'delete_hs' => $this->deleteHs(),
                'save_settings' => $this->saveSettings(),
                'reset_demo' => $this->resetDemo(),
                default => redirect_to($returnUrl),
            };
        } catch (\Throwable $e) {
            if (is_ajax_request()) {
                json_response(['ok' => false, 'message' => $e->getMessage()], 400);
            }
            flash_set('danger', $e->getMessage());
            redirect_to($returnUrl);
        }
    }

    private function createProject(): never
    {
        $id = $this->repo->createProject($_POST);
        flash_set('success', 'Project baru berhasil dibuat lengkap dengan checklist dokumen sesuai PT.');
        redirect_to(app_url('projects', ['id' => $id]));
    }

    private function updateProject(string $returnUrl): never
    {
        $id = (int) ($_POST['id'] ?? 0);
        $this->repo->updateProject($id, $_POST);
        flash_set('success', 'Perubahan data project berhasil disimpan.');
        redirect_to($returnUrl);
    }

    private function updateStage(string $returnUrl): never
    {
        $id = (int) ($_POST['id'] ?? 0);
        $stage = (string) ($_POST['stage'] ?? 'PERSIAPAN');
        $this->repo->updateProjectStage($id, $stage);
        $msg = $stage === 'CLOSING' ? 'Project ditandai Closing / Selesai.' : 'Tahap project berhasil diperbarui.';
        if (is_ajax_request()) {
            $proj = $this->repo->getProjectById($id);
            json_response(['ok' => true, 'message' => $msg, 'project' => $proj]);
        }
        flash_set('success', $msg);
        redirect_to($returnUrl);
    }

    private function updateBc25(string $returnUrl): never
    {
        $id = (int) ($_POST['project_id'] ?? 0);
        $hasBc25 = !empty($_POST['has_bc25']) ? 1 : 0;
        $noAju = (string) ($_POST['bc25_no_aju'] ?? '');
        $status = (string) ($_POST['bc25_status'] ?? 'BELUM');
        $this->repo->updateBc25($id, $hasBc25, $noAju, $status);
        flash_set('success', 'Status BC 2.5 & kebutuhan dokumen LS diperbarui.');
        redirect_to($returnUrl);
    }

    private function deleteProject(): never
    {
        $id = (int) ($_POST['id'] ?? 0);
        $this->repo->deleteProject($id);
        flash_set('success', 'Project berhasil dihapus.');
        redirect_to(app_url('projects'));
    }

    private function toggleDoc(string $returnUrl): never
    {
        $docId = (int) ($_POST['doc_id'] ?? 0);
        $project = $this->repo->toggleDocument($docId);
        if (is_ajax_request()) {
            $prog = $project ? Format::docProgress($project['documents']) : null;
            json_response(['ok' => $project !== null, 'progress' => $prog]);
        }
        redirect_to($returnUrl);
    }

    private function toggleDocNeeded(string $returnUrl): never
    {
        $docId = (int) ($_POST['doc_id'] ?? 0);
        $needed = !empty($_POST['is_needed']) ? 1 : 0;
        $project = $this->repo->toggleDocumentNeeded($docId, $needed);
        if (is_ajax_request()) {
            $prog = $project ? Format::docProgress($project['documents']) : null;
            json_response(['ok' => $project !== null, 'progress' => $prog]);
        }
        flash_set('success', $needed === 1 ? 'Dokumen ditandai Dibutuhkan (wajib).' : 'Dokumen ditandai Tidak Dibutuhkan.');
        redirect_to($returnUrl);
    }

    private function updateDocRef(string $returnUrl): never
    {
        $docId = (int) ($_POST['doc_id'] ?? 0);
        $ref = (string) ($_POST['doc_ref'] ?? '');
        $this->repo->updateDocumentRef($docId, $ref);
        if (is_ajax_request()) {
            json_response(['ok' => true, 'message' => 'Nomor referensi disimpan.']);
        }
        flash_set('success', 'Nomor referensi dokumen disimpan.');
        redirect_to($returnUrl);
    }

    private function addCustomDoc(string $returnUrl): never
    {
        $projectId = (int) ($_POST['project_id'] ?? 0);
        $label = (string) ($_POST['doc_label'] ?? '');
        $required = !empty($_POST['is_required']) ? 1 : 0;
        $group = (string) ($_POST['doc_group'] ?? 'TAMBAHAN');
        $this->repo->addCustomDocument($projectId, $label, $required, $group);
        flash_set('success', 'Dokumen tambahan dimasukkan ke checklist.');
        redirect_to($returnUrl);
    }

    private function deleteDoc(string $returnUrl): never
    {
        $docId = (int) ($_POST['doc_id'] ?? 0);
        $this->repo->deleteDocument($docId);
        flash_set('success', 'Dokumen dihapus dari checklist.');
        redirect_to($returnUrl);
    }

    private function syncKurs(string $returnUrl): never
    {
        $res = $this->repo->syncKursPajakIfStale(0, true, $this->config['kurs_source_url']);
        flash_set($res['ok'] ? 'success' : 'warning', (string) $res['message']);
        redirect_to($returnUrl);
    }

    private function updateManualRate(): never
    {
        $code = (string) ($_POST['currency_code'] ?? '');
        $rate = (float) ($_POST['rate_idr'] ?? 0);
        $this->repo->updateManualRate($code, $rate);
        flash_set('success', "Kurs manual {$code} berhasil diperbarui.");
        redirect_to(app_url('rates'));
    }

    private function saveCalculation(): never
    {
        $items = [];
        $hsList = $_POST['item_hs'] ?? [];
        $descList = $_POST['item_desc'] ?? [];
        $valList = $_POST['item_val'] ?? [];
        $mfnList = $_POST['item_mfn'] ?? [];
        $ftaList = $_POST['item_fta'] ?? [];
        $bmtList = $_POST['item_bmt'] ?? [];
        foreach ((array) $hsList as $i => $hs) {
            $items[] = [
                'hs_code' => $hs,
                'description' => $descList[$i] ?? '',
                'goods_value' => $valList[$i] ?? 0,
                'bm_mfn' => $mfnList[$i] ?? 0,
                'bm_fta' => $ftaList[$i] ?? 0,
                'bmt' => $bmtList[$i] ?? 0,
            ];
        }
        $localCharges = [];
        $lcLabels = $_POST['lc_label'] ?? [];
        $lcAmounts = $_POST['lc_amount'] ?? [];
        foreach ((array) $lcLabels as $i => $lbl) {
            $localCharges[] = ['label' => $lbl, 'amount_idr' => $lcAmounts[$i] ?? 0];
        }

        $res = CustomsMath::calculate([
            'incoterm' => $_POST['incoterm'] ?? 'FOB',
            'ndpbm' => $_POST['ndpbm'] ?? 0,
            'freight' => $_POST['freight'] ?? 0,
            'inland_origin' => $_POST['inland_origin'] ?? 0,
            'insurance' => $_POST['insurance'] ?? 0,
            'auto_insurance' => !empty($_POST['auto_insurance']),
            'use_fta' => !empty($_POST['use_fta']),
            'ppn_mode' => $_POST['ppn_mode'] ?? 'DPP_NILAI_LAIN',
            'pph22_mode' => $_POST['pph22_mode'] ?? 'API_2_5',
            'total_units' => $_POST['total_units'] ?? 1,
            'items' => $items,
            'local_charges' => $localCharges,
        ]);

        $this->repo->saveCalculation([
            'project_id' => $_POST['project_id'] ?? null,
            'title' => $_POST['title'] ?? 'Simulasi Bea Masuk',
            'currency' => $_POST['currency'] ?? 'USD',
            'ndpbm' => $_POST['ndpbm'] ?? 0,
            'cif_foreign' => $res['cif_foreign'],
            'total_billing_idr' => $res['total_billing_idr'],
            'total_landed_cost_idr' => $res['total_landed_cost_idr'],
            'fta_applied' => !empty($_POST['use_fta']),
            'savings_idr' => $res['fta_savings_idr'],
        ]);
        flash_set('success', 'Hasil kalkulasi Bea Masuk & PDRI disimpan ke riwayat.');
        redirect_to(app_url('calculator'));
    }

    private function deleteCalculation(): never
    {
        $this->repo->deleteCalculation((int) ($_POST['id'] ?? 0));
        flash_set('success', 'Riwayat kalkulasi dihapus.');
        redirect_to(app_url('calculator'));
    }

    private function createHs(): never
    {
        $this->repo->createHsCode($_POST);
        flash_set('success', 'Referensi HS Code ditambahkan.');
        redirect_to(app_url('hscode'));
    }

    private function deleteHs(): never
    {
        $this->repo->deleteHsCode((int) ($_POST['id'] ?? 0));
        flash_set('success', 'Referensi HS Code dihapus.');
        redirect_to(app_url('hscode'));
    }

    private function saveSettings(): never
    {
        $days = max(1, min(60, (int) ($_POST['eta_reminder_days'] ?? 7)));
        $autoSync = !empty($_POST['auto_sync_kurs']) ? '1' : '0';
        $this->repo->setSetting('eta_reminder_days', (string) $days);
        $this->repo->setSetting('auto_sync_kurs', $autoSync);
        flash_set('success', 'Pengaturan reminder & auto-update kurs pajak disimpan.');
        redirect_to(app_url('settings'));
    }

    private function resetDemo(): never
    {
        $this->repo->resetDemoProjects();
        flash_set('success', 'Data contoh 3 perusahaan berhasil dimuat ulang.');
        redirect_to(app_url('overview'));
    }
}

CREATE TABLE IF NOT EXISTS companies (
    code VARCHAR(10) PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    short_label VARCHAR(40) NOT NULL,
    default_doc_type VARCHAR(20) NOT NULL,
    description VARCHAR(255) NOT NULL DEFAULT '',
    accent_color VARCHAR(20) NOT NULL DEFAULT '#0d7377',
    sort_order INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS projects (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_code VARCHAR(10) NOT NULL,
    project_code VARCHAR(40) NOT NULL UNIQUE,
    project_name VARCHAR(200) NOT NULL,
    option_code VARCHAR(30) NOT NULL,
    doc_type VARCHAR(20) NOT NULL,
    has_bc25 TINYINT(1) NOT NULL DEFAULT 0,
    bc25_no_aju VARCHAR(64) NOT NULL DEFAULT '',
    bc25_status ENUM('BELUM','PROSES','SELESAI') NOT NULL DEFAULT 'BELUM',
    no_aju VARCHAR(64) NOT NULL DEFAULT '',
    nopen VARCHAR(40) NOT NULL DEFAULT '',
    nopen_date DATE NULL,
    bl_number VARCHAR(80) NOT NULL DEFAULT '',
    container_no VARCHAR(40) NOT NULL DEFAULT '',
    container_size ENUM('20GP','40GP','40HC','LCL','AIR') NOT NULL DEFAULT '40HC',
    vessel_name VARCHAR(120) NOT NULL DEFAULT '',
    supplier_name VARCHAR(200) NOT NULL DEFAULT '',
    origin_country VARCHAR(80) NOT NULL DEFAULT '',
    pol VARCHAR(120) NOT NULL DEFAULT '',
    pod VARCHAR(120) NOT NULL DEFAULT 'Tanjung Priok, ID',
    incoterm ENUM('FOB','CIF','CFR','EXW','DAP','DDP') NOT NULL DEFAULT 'FOB',
    commodity VARCHAR(255) NOT NULL DEFAULT '',
    hs_code VARCHAR(30) NOT NULL DEFAULT '',
    currency VARCHAR(8) NOT NULL DEFAULT 'USD',
    cif_value DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    estimated_duty_idr DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    billing_code VARCHAR(40) NOT NULL DEFAULT '',
    billing_paid TINYINT(1) NOT NULL DEFAULT 0,
    eta_date DATE NULL,
    discharge_date DATE NULL,
    free_time_days INT NOT NULL DEFAULT 7,
    target_closing_date DATE NULL,
    closed_at DATE NULL,
    lane ENUM('BELUM','HIJAU','KUNING','MERAH','MITA_AEO') NOT NULL DEFAULT 'BELUM',
    stage ENUM('PERSIAPAN','SUBMIT_BC','PROSES_LANJUT','BILLING_PERIKSA','SPPB_BONGKAR','CLOSING') NOT NULL DEFAULT 'PERSIAPAN',
    notes TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_projects_company (company_code),
    INDEX idx_projects_stage (stage),
    INDEX idx_projects_eta (eta_date),
    CONSTRAINT fk_projects_company FOREIGN KEY (company_code) REFERENCES companies(code) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_documents (
    id INT AUTO_INCREMENT PRIMARY KEY,
    project_id INT NOT NULL,
    doc_group ENUM('UTAMA','BC25','TAMBAHAN') NOT NULL DEFAULT 'UTAMA',
    doc_code VARCHAR(40) NOT NULL DEFAULT 'CUSTOM',
    doc_label VARCHAR(180) NOT NULL,
    is_required TINYINT(1) NOT NULL DEFAULT 1,
    is_needed TINYINT(1) NOT NULL DEFAULT 1,
    is_checked TINYINT(1) NOT NULL DEFAULT 0,
    is_auto_filled TINYINT(1) NOT NULL DEFAULT 0,
    doc_ref VARCHAR(100) NOT NULL DEFAULT '',
    checked_at DATETIME NULL,
    sort_order INT NOT NULL DEFAULT 0,
    INDEX idx_proj_docs_project (project_id),
    CONSTRAINT fk_proj_docs_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exchange_rates (
    currency_code VARCHAR(8) PRIMARY KEY,
    currency_name VARCHAR(120) NOT NULL,
    rate_raw DECIMAL(18,4) NOT NULL,
    unit INT NOT NULL DEFAULT 1,
    rate_idr DECIMAL(18,4) NOT NULL,
    change_idr DECIMAL(18,4) NOT NULL DEFAULT 0.0000,
    kmk_number VARCHAR(100) NOT NULL DEFAULT '',
    effective_period VARCHAR(120) NOT NULL DEFAULT '',
    source VARCHAR(120) NOT NULL DEFAULT 'Kemenkeu (Kurs Pajak)',
    fetched_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS hs_codes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(30) NOT NULL,
    description VARCHAR(300) NOT NULL,
    category VARCHAR(80) NOT NULL DEFAULT 'Umum',
    bm_mfn DECIMAL(8,2) NOT NULL DEFAULT 0.00,
    bm_fta DECIMAL(8,2) NOT NULL DEFAULT 0.00,
    fta_scheme VARCHAR(80) NOT NULL DEFAULT 'ACFTA (Form E)',
    bmt DECIMAL(8,2) NOT NULL DEFAULT 0.00,
    ppn DECIMAL(8,2) NOT NULL DEFAULT 11.00,
    pph22_api DECIMAL(8,2) NOT NULL DEFAULT 2.50,
    pph22_non_api DECIMAL(8,2) NOT NULL DEFAULT 7.50,
    is_lartas TINYINT(1) NOT NULL DEFAULT 0,
    lartas_agencies VARCHAR(255) NOT NULL DEFAULT '',
    required_docs VARCHAR(255) NOT NULL DEFAULT '',
    notes TEXT NULL,
    is_custom TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS duty_calculations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    project_id INT NULL,
    title VARCHAR(200) NOT NULL,
    currency VARCHAR(8) NOT NULL DEFAULT 'USD',
    ndpbm DECIMAL(18,4) NOT NULL DEFAULT 0.0000,
    cif_foreign DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    total_billing_idr DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    total_landed_cost_idr DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    fta_applied TINYINT(1) NOT NULL DEFAULT 0,
    savings_idr DECIMAL(18,2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_calc_project FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS app_settings (
    setting_key VARCHAR(80) PRIMARY KEY,
    setting_value TEXT NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

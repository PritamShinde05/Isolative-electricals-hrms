-- V4: Leave Management & Configurable Indian Payroll Tables

CREATE TABLE leave_types (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(30) NOT NULL,
    name VARCHAR(100) NOT NULL,
    paid BOOLEAN NOT NULL DEFAULT TRUE,
    allow_half_day BOOLEAN NOT NULL DEFAULT TRUE,
    requires_document BOOLEAN NOT NULL DEFAULT FALSE,
    default_annual_quota DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    carry_forward_allowed BOOLEAN NOT NULL DEFAULT FALSE,
    max_carry_forward DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_leave_types_code UNIQUE (code)
);

CREATE TABLE leave_policies (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    leave_type_id BIGINT NOT NULL,
    employee_category VARCHAR(60),
    annual_entitlement DECIMAL(5,2) NOT NULL,
    accrual_frequency VARCHAR(30) NOT NULL DEFAULT 'ANNUAL',
    require_manager_approval BOOLEAN NOT NULL DEFAULT TRUE,
    require_hr_approval BOOLEAN NOT NULL DEFAULT FALSE,
    min_notice_days INT NOT NULL DEFAULT 0,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_lp_type FOREIGN KEY (leave_type_id) REFERENCES leave_types(id)
);

CREATE TABLE leave_balances (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    employee_id BIGINT NOT NULL,
    leave_type_id BIGINT NOT NULL,
    leave_year INT NOT NULL,
    allocated_days DECIMAL(6,2) NOT NULL DEFAULT 0.00,
    used_days DECIMAL(6,2) NOT NULL DEFAULT 0.00,
    pending_days DECIMAL(6,2) NOT NULL DEFAULT 0.00,
    available_days DECIMAL(6,2) NOT NULL DEFAULT 0.00,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_lb_emp_type_year UNIQUE (employee_id, leave_type_id, leave_year),
    CONSTRAINT fk_lb_employee FOREIGN KEY (employee_id) REFERENCES employees(id),
    CONSTRAINT fk_lb_type FOREIGN KEY (leave_type_id) REFERENCES leave_types(id)
);

CREATE TABLE leave_requests (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    employee_id BIGINT NOT NULL,
    leave_type_id BIGINT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    partial_day BOOLEAN NOT NULL DEFAULT FALSE,
    half_day_session VARCHAR(20),
    total_days DECIMAL(5,2) NOT NULL,
    reason VARCHAR(500) NOT NULL,
    supporting_doc_id BIGINT NULL,
    status VARCHAR(40) NOT NULL,
    current_approver_role VARCHAR(50),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_lr_employee FOREIGN KEY (employee_id) REFERENCES employees(id),
    CONSTRAINT fk_lr_type FOREIGN KEY (leave_type_id) REFERENCES leave_types(id)
);

CREATE TABLE leave_approvals (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    leave_request_id BIGINT NOT NULL,
    approver_user_id BIGINT NOT NULL,
    approver_role VARCHAR(50) NOT NULL,
    decision VARCHAR(30) NOT NULL,
    comments VARCHAR(500),
    decided_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_la_request FOREIGN KEY (leave_request_id) REFERENCES leave_requests(id),
    CONSTRAINT fk_la_user FOREIGN KEY (approver_user_id) REFERENCES users(id)
);

CREATE TABLE salary_components (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(40) NOT NULL,
    name VARCHAR(120) NOT NULL,
    component_type VARCHAR(30) NOT NULL,
    calculation_mode VARCHAR(30) NOT NULL,
    percentage_of_basic DECIMAL(6,2) DEFAULT 0.00,
    taxable BOOLEAN NOT NULL DEFAULT TRUE,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_salary_components_code UNIQUE (code)
);

CREATE TABLE statutory_rules (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    rule_code VARCHAR(40) NOT NULL,
    rule_name VARCHAR(120) NOT NULL,
    effective_from DATE NOT NULL,
    effective_to DATE NULL,
    employee_pf_rate DECIMAL(6,4) NOT NULL DEFAULT 0.1200,
    employer_pf_rate DECIMAL(6,4) NOT NULL DEFAULT 0.1200,
    pf_wage_ceiling DECIMAL(15,2) NOT NULL DEFAULT 15000.00,
    esi_employee_rate DECIMAL(6,4) NOT NULL DEFAULT 0.0075,
    esi_employer_rate DECIMAL(6,4) NOT NULL DEFAULT 0.0325,
    esi_gross_ceiling DECIMAL(15,2) NOT NULL DEFAULT 21000.00,
    professional_tax_flat DECIMAL(15,2) NOT NULL DEFAULT 200.00,
    professional_tax_threshold DECIMAL(15,2) NOT NULL DEFAULT 10000.00,
    tds_annual_exemption DECIMAL(15,2) NOT NULL DEFAULT 700000.00,
    tds_flat_rate DECIMAL(6,4) NOT NULL DEFAULT 0.1000,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    notes VARCHAR(500),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_statutory_rule_code_eff UNIQUE (rule_code, effective_from)
);

CREATE TABLE salary_structures (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    employee_id BIGINT NOT NULL,
    effective_from DATE NOT NULL,
    effective_to DATE NULL,
    basic_salary DECIMAL(15,2) NOT NULL,
    hra DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    conveyance_allowance DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    other_allowances DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    pf_applicable BOOLEAN NOT NULL DEFAULT TRUE,
    esi_applicable BOOLEAN NOT NULL DEFAULT FALSE,
    pt_applicable BOOLEAN NOT NULL DEFAULT TRUE,
    tds_monthly_override DECIMAL(15,2) NULL,
    gross_monthly_ctc DECIMAL(15,2) NOT NULL,
    statutory_rule_id BIGINT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ss_employee FOREIGN KEY (employee_id) REFERENCES employees(id),
    CONSTRAINT fk_ss_stat_rule FOREIGN KEY (statutory_rule_id) REFERENCES statutory_rules(id)
);

CREATE TABLE salary_revision_history (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    employee_id BIGINT NOT NULL,
    previous_gross DECIMAL(15,2) NOT NULL,
    new_gross DECIMAL(15,2) NOT NULL,
    effective_date DATE NOT NULL,
    reason VARCHAR(255),
    revised_by VARCHAR(100) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_srh_employee FOREIGN KEY (employee_id) REFERENCES employees(id)
);

CREATE TABLE payroll_runs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    payroll_year INT NOT NULL,
    payroll_month INT NOT NULL,
    period_label VARCHAR(40) NOT NULL,
    status VARCHAR(30) NOT NULL,
    total_employees INT NOT NULL DEFAULT 0,
    total_gross DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    total_deductions DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    total_net_pay DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    created_by VARCHAR(100) NOT NULL,
    approved_by VARCHAR(100),
    approved_at TIMESTAMP NULL,
    locked_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_payroll_run_period UNIQUE (payroll_year, payroll_month)
);

CREATE TABLE payroll_details (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    payroll_run_id BIGINT NOT NULL,
    employee_id BIGINT NOT NULL,
    salary_structure_id BIGINT NOT NULL,
    working_days INT NOT NULL,
    payable_days DECIMAL(5,2) NOT NULL,
    lwp_days DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    basic_pay DECIMAL(15,2) NOT NULL,
    hra_pay DECIMAL(15,2) NOT NULL,
    conveyance_pay DECIMAL(15,2) NOT NULL,
    other_allowances_pay DECIMAL(15,2) NOT NULL,
    overtime_pay DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    bonus_pay DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    gross_earnings DECIMAL(15,2) NOT NULL,
    employee_pf DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    employer_pf DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    employee_esi DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    employer_esi DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    professional_tax DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    tds_deduction DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    other_deductions DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    total_deductions DECIMAL(15,2) NOT NULL,
    net_salary DECIMAL(15,2) NOT NULL,
    calculation_breakdown TEXT,
    CONSTRAINT uq_payroll_detail_run_emp UNIQUE (payroll_run_id, employee_id),
    CONSTRAINT fk_pd_run FOREIGN KEY (payroll_run_id) REFERENCES payroll_runs(id),
    CONSTRAINT fk_pd_employee FOREIGN KEY (employee_id) REFERENCES employees(id),
    CONSTRAINT fk_pd_structure FOREIGN KEY (salary_structure_id) REFERENCES salary_structures(id)
);

CREATE TABLE payroll_approvals (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    payroll_run_id BIGINT NOT NULL,
    approver_user_id BIGINT NOT NULL,
    action VARCHAR(30) NOT NULL,
    comments VARCHAR(500),
    acted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_pa_run FOREIGN KEY (payroll_run_id) REFERENCES payroll_runs(id),
    CONSTRAINT fk_pa_user FOREIGN KEY (approver_user_id) REFERENCES users(id)
);

CREATE TABLE payroll_adjustments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    payroll_run_id BIGINT NOT NULL,
    employee_id BIGINT NOT NULL,
    adjustment_type VARCHAR(30) NOT NULL,
    amount DECIMAL(15,2) NOT NULL,
    reason VARCHAR(500) NOT NULL,
    created_by VARCHAR(100) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_padj_run FOREIGN KEY (payroll_run_id) REFERENCES payroll_runs(id),
    CONSTRAINT fk_padj_emp FOREIGN KEY (employee_id) REFERENCES employees(id)
);

CREATE TABLE payslips (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    payroll_detail_id BIGINT NOT NULL,
    employee_id BIGINT NOT NULL,
    payroll_year INT NOT NULL,
    payroll_month INT NOT NULL,
    payslip_number VARCHAR(60) NOT NULL,
    storage_path VARCHAR(500),
    generated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_payslip_detail UNIQUE (payroll_detail_id),
    CONSTRAINT uq_payslip_number UNIQUE (payslip_number),
    CONSTRAINT fk_ps_detail FOREIGN KEY (payroll_detail_id) REFERENCES payroll_details(id),
    CONSTRAINT fk_ps_emp FOREIGN KEY (employee_id) REFERENCES employees(id)
);

CREATE INDEX idx_leave_requests_emp_dates ON leave_requests(employee_id, start_date, end_date);
CREATE INDEX idx_leave_requests_status ON leave_requests(status);
CREATE INDEX idx_payroll_details_emp ON payroll_details(employee_id);

-- V2: Recruitment & Onboarding Modules

CREATE TABLE job_openings (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    job_code VARCHAR(30) NOT NULL,
    title VARCHAR(150) NOT NULL,
    description TEXT NOT NULL,
    required_skills TEXT,
    educational_qualification VARCHAR(200),
    min_experience_years INT NOT NULL DEFAULT 0,
    max_experience_years INT,
    vacancies INT NOT NULL DEFAULT 1,
    employment_type VARCHAR(40) NOT NULL,
    department_id BIGINT NOT NULL,
    designation_id BIGINT NULL,
    status VARCHAR(30) NOT NULL,
    application_deadline DATE,
    created_by_user_id BIGINT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_job_openings_code UNIQUE (job_code),
    CONSTRAINT fk_job_dept FOREIGN KEY (department_id) REFERENCES departments(id),
    CONSTRAINT fk_job_desig FOREIGN KEY (designation_id) REFERENCES designations(id)
);

CREATE TABLE candidates (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(150) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    highest_qualification VARCHAR(150),
    total_experience_years DECIMAL(4,1) DEFAULT 0.0,
    current_company VARCHAR(150),
    skills TEXT,
    resume_storage_path VARCHAR(500),
    resume_original_name VARCHAR(255),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_candidates_email UNIQUE (email)
);

CREATE TABLE applications (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    job_opening_id BIGINT NOT NULL,
    candidate_id BIGINT NOT NULL,
    status VARCHAR(40) NOT NULL,
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    source VARCHAR(80),
    notes TEXT,
    updated_by VARCHAR(100),
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_application_job_candidate UNIQUE (job_opening_id, candidate_id),
    CONSTRAINT fk_app_job FOREIGN KEY (job_opening_id) REFERENCES job_openings(id),
    CONSTRAINT fk_app_candidate FOREIGN KEY (candidate_id) REFERENCES candidates(id)
);

CREATE TABLE interviews (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    application_id BIGINT NOT NULL,
    round_name VARCHAR(80) NOT NULL,
    interviewer_employee_id BIGINT NULL,
    scheduled_at TIMESTAMP NOT NULL,
    mode VARCHAR(40) NOT NULL,
    location_or_link VARCHAR(255),
    status VARCHAR(40) NOT NULL,
    rating INT,
    feedback TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_int_application FOREIGN KEY (application_id) REFERENCES applications(id),
    CONSTRAINT fk_int_interviewer FOREIGN KEY (interviewer_employee_id) REFERENCES employees(id)
);

CREATE TABLE onboarding_records (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    candidate_id BIGINT NULL,
    employee_id BIGINT NULL,
    proposed_full_name VARCHAR(150) NOT NULL,
    proposed_email VARCHAR(150) NOT NULL,
    department_id BIGINT NOT NULL,
    designation_id BIGINT NULL,
    reporting_manager_id BIGINT NULL,
    joining_date DATE NOT NULL,
    status VARCHAR(40) NOT NULL,
    offer_letter_doc_id BIGINT NULL,
    appointment_letter_doc_id BIGINT NULL,
    completed_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ob_candidate FOREIGN KEY (candidate_id) REFERENCES candidates(id),
    CONSTRAINT fk_ob_employee FOREIGN KEY (employee_id) REFERENCES employees(id),
    CONSTRAINT fk_ob_dept FOREIGN KEY (department_id) REFERENCES departments(id),
    CONSTRAINT fk_ob_desig FOREIGN KEY (designation_id) REFERENCES designations(id),
    CONSTRAINT fk_ob_manager FOREIGN KEY (reporting_manager_id) REFERENCES employees(id)
);

CREATE TABLE onboarding_tasks (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    onboarding_record_id BIGINT NOT NULL,
    task_title VARCHAR(180) NOT NULL,
    category VARCHAR(60) NOT NULL,
    mandatory BOOLEAN NOT NULL DEFAULT TRUE,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    completed_by VARCHAR(100),
    completed_at TIMESTAMP NULL,
    remarks VARCHAR(500),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_obt_record FOREIGN KEY (onboarding_record_id) REFERENCES onboarding_records(id)
);

CREATE INDEX idx_applications_status ON applications(status);
CREATE INDEX idx_onboarding_status ON onboarding_records(status);

-- V3: Shifts, Holidays, Biometric Devices/Events & Attendance Management

CREATE TABLE shifts (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(30) NOT NULL,
    name VARCHAR(100) NOT NULL,
    shift_type VARCHAR(40) NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    break_minutes INT NOT NULL DEFAULT 30,
    grace_minutes INT NOT NULL DEFAULT 15,
    cross_midnight BOOLEAN NOT NULL DEFAULT FALSE,
    weekly_off_days VARCHAR(60) NOT NULL DEFAULT 'SUNDAY',
    overtime_allowed BOOLEAN NOT NULL DEFAULT FALSE,
    standard_work_minutes INT NOT NULL DEFAULT 480,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_shifts_code UNIQUE (code)
);

CREATE TABLE employee_shifts (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    employee_id BIGINT NOT NULL,
    shift_id BIGINT NOT NULL,
    effective_from DATE NOT NULL,
    effective_to DATE NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_es_employee FOREIGN KEY (employee_id) REFERENCES employees(id),
    CONSTRAINT fk_es_shift FOREIGN KEY (shift_id) REFERENCES shifts(id)
);

CREATE TABLE shift_change_history (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    employee_id BIGINT NOT NULL,
    previous_shift_id BIGINT NULL,
    new_shift_id BIGINT NOT NULL,
    effective_date DATE NOT NULL,
    reason VARCHAR(255),
    changed_by VARCHAR(100) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_sch_employee FOREIGN KEY (employee_id) REFERENCES employees(id),
    CONSTRAINT fk_sch_prev FOREIGN KEY (previous_shift_id) REFERENCES shifts(id),
    CONSTRAINT fk_sch_new FOREIGN KEY (new_shift_id) REFERENCES shifts(id)
);

CREATE TABLE holidays (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    holiday_date DATE NOT NULL,
    name VARCHAR(120) NOT NULL,
    holiday_type VARCHAR(40) NOT NULL,
    optional_holiday BOOLEAN NOT NULL DEFAULT FALSE,
    description VARCHAR(255),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_holidays_date_name UNIQUE (holiday_date, name)
);

CREATE TABLE biometric_devices (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    device_code VARCHAR(50) NOT NULL,
    device_name VARCHAR(120) NOT NULL,
    vendor_adapter VARCHAR(80) NOT NULL,
    ip_address VARCHAR(64),
    port INT,
    location VARCHAR(120),
    timezone VARCHAR(60) NOT NULL DEFAULT 'Asia/Kolkata',
    active BOOLEAN NOT NULL DEFAULT TRUE,
    last_sync_at TIMESTAMP NULL,
    last_sync_status VARCHAR(40),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_biometric_devices_code UNIQUE (device_code)
);

CREATE TABLE biometric_device_users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    device_id BIGINT NOT NULL,
    employee_id BIGINT NOT NULL,
    device_user_code VARCHAR(60) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_bdu_device_user UNIQUE (device_id, device_user_code),
    CONSTRAINT uq_bdu_device_emp UNIQUE (device_id, employee_id),
    CONSTRAINT fk_bdu_device FOREIGN KEY (device_id) REFERENCES biometric_devices(id),
    CONSTRAINT fk_bdu_employee FOREIGN KEY (employee_id) REFERENCES employees(id)
);

CREATE TABLE biometric_events (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    device_id BIGINT NOT NULL,
    device_user_code VARCHAR(60) NOT NULL,
    employee_id BIGINT NULL,
    event_timestamp TIMESTAMP NOT NULL,
    punch_type VARCHAR(20) NOT NULL,
    event_hash VARCHAR(128) NOT NULL,
    raw_payload TEXT,
    processing_status VARCHAR(30) NOT NULL,
    error_message VARCHAR(255),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_biometric_event_hash UNIQUE (event_hash),
    CONSTRAINT fk_be_device FOREIGN KEY (device_id) REFERENCES biometric_devices(id),
    CONSTRAINT fk_be_employee FOREIGN KEY (employee_id) REFERENCES employees(id)
);

CREATE TABLE biometric_sync_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    device_id BIGINT NOT NULL,
    sync_started_at TIMESTAMP NOT NULL,
    sync_finished_at TIMESTAMP NULL,
    events_fetched INT NOT NULL DEFAULT 0,
    events_processed INT NOT NULL DEFAULT 0,
    duplicates_skipped INT NOT NULL DEFAULT 0,
    failures_count INT NOT NULL DEFAULT 0,
    status VARCHAR(30) NOT NULL,
    message TEXT,
    triggered_by VARCHAR(100) NOT NULL,
    CONSTRAINT fk_bsl_device FOREIGN KEY (device_id) REFERENCES biometric_devices(id)
);

CREATE TABLE attendance_records (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    employee_id BIGINT NOT NULL,
    attendance_date DATE NOT NULL,
    shift_id BIGINT NULL,
    check_in_time TIMESTAMP NULL,
    check_out_time TIMESTAMP NULL,
    break_minutes INT NOT NULL DEFAULT 0,
    worked_minutes INT NOT NULL DEFAULT 0,
    overtime_minutes INT NOT NULL DEFAULT 0,
    late_minutes INT NOT NULL DEFAULT 0,
    early_departure_minutes INT NOT NULL DEFAULT 0,
    status VARCHAR(30) NOT NULL,
    source VARCHAR(30) NOT NULL,
    reconciled BOOLEAN NOT NULL DEFAULT TRUE,
    remarks VARCHAR(500),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_attendance_emp_date UNIQUE (employee_id, attendance_date),
    CONSTRAINT fk_att_employee FOREIGN KEY (employee_id) REFERENCES employees(id),
    CONSTRAINT fk_att_shift FOREIGN KEY (shift_id) REFERENCES shifts(id)
);

CREATE TABLE attendance_corrections (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    employee_id BIGINT NOT NULL,
    attendance_record_id BIGINT NULL,
    attendance_date DATE NOT NULL,
    requested_check_in TIMESTAMP NULL,
    requested_check_out TIMESTAMP NULL,
    reason VARCHAR(500) NOT NULL,
    status VARCHAR(30) NOT NULL,
    reviewed_by_user_id BIGINT NULL,
    review_comment VARCHAR(500),
    reviewed_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ac_employee FOREIGN KEY (employee_id) REFERENCES employees(id),
    CONSTRAINT fk_ac_record FOREIGN KEY (attendance_record_id) REFERENCES attendance_records(id)
);

CREATE INDEX idx_attendance_date ON attendance_records(attendance_date);
CREATE INDEX idx_biometric_events_ts ON biometric_events(event_timestamp, processing_status);
CREATE INDEX idx_employee_shifts_emp ON employee_shifts(employee_id, effective_from);

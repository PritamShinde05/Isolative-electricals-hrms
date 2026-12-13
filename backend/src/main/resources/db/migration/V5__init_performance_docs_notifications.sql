-- V5: Performance, Secure Documents, Notifications, Announcements & HR Requests

CREATE TABLE performance_cycles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    cycle_type VARCHAR(30) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status VARCHAR(30) NOT NULL,
    self_weight_percent INT NOT NULL DEFAULT 30,
    manager_weight_percent INT NOT NULL DEFAULT 70,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE goals (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    cycle_id BIGINT NOT NULL,
    employee_id BIGINT NOT NULL,
    title VARCHAR(180) NOT NULL,
    kpi_metric VARCHAR(180) NOT NULL,
    target_value VARCHAR(120) NOT NULL,
    weight_percent INT NOT NULL DEFAULT 25,
    progress_percent INT NOT NULL DEFAULT 0,
    status VARCHAR(30) NOT NULL,
    created_by VARCHAR(100) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_goal_cycle FOREIGN KEY (cycle_id) REFERENCES performance_cycles(id),
    CONSTRAINT fk_goal_emp FOREIGN KEY (employee_id) REFERENCES employees(id)
);

CREATE TABLE performance_reviews (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    cycle_id BIGINT NOT NULL,
    employee_id BIGINT NOT NULL,
    reviewer_employee_id BIGINT NULL,
    self_rating DECIMAL(3,2) NULL,
    self_comments TEXT,
    manager_rating DECIMAL(3,2) NULL,
    manager_comments TEXT,
    final_rating DECIMAL(3,2) NULL,
    improvement_plan TEXT,
    status VARCHAR(30) NOT NULL,
    submitted_at TIMESTAMP NULL,
    reviewed_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_pr_cycle_emp UNIQUE (cycle_id, employee_id),
    CONSTRAINT fk_pr_cycle FOREIGN KEY (cycle_id) REFERENCES performance_cycles(id),
    CONSTRAINT fk_pr_emp FOREIGN KEY (employee_id) REFERENCES employees(id),
    CONSTRAINT fk_pr_reviewer FOREIGN KEY (reviewer_employee_id) REFERENCES employees(id)
);

CREATE TABLE feedback (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    review_id BIGINT NULL,
    employee_id BIGINT NOT NULL,
    author_user_id BIGINT NOT NULL,
    feedback_type VARCHAR(40) NOT NULL,
    comments TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_fb_review FOREIGN KEY (review_id) REFERENCES performance_reviews(id),
    CONSTRAINT fk_fb_emp FOREIGN KEY (employee_id) REFERENCES employees(id),
    CONSTRAINT fk_fb_author FOREIGN KEY (author_user_id) REFERENCES users(id)
);

CREATE TABLE document_categories (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(40) NOT NULL,
    name VARCHAR(100) NOT NULL,
    confidential BOOLEAN NOT NULL DEFAULT TRUE,
    retention_days INT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_doc_categories_code UNIQUE (code)
);

CREATE TABLE documents (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    category_id BIGINT NOT NULL,
    employee_id BIGINT NULL,
    title VARCHAR(180) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    stored_filename VARCHAR(255) NOT NULL,
    storage_relative_path VARCHAR(500) NOT NULL,
    content_type VARCHAR(120) NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    visibility_scope VARCHAR(40) NOT NULL,
    uploaded_by_user_id BIGINT NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_doc_category FOREIGN KEY (category_id) REFERENCES document_categories(id),
    CONSTRAINT fk_doc_employee FOREIGN KEY (employee_id) REFERENCES employees(id),
    CONSTRAINT fk_doc_uploader FOREIGN KEY (uploaded_by_user_id) REFERENCES users(id)
);

CREATE TABLE notifications (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    recipient_user_id BIGINT NOT NULL,
    title VARCHAR(160) NOT NULL,
    message VARCHAR(500) NOT NULL,
    notification_type VARCHAR(40) NOT NULL,
    reference_type VARCHAR(60),
    reference_id VARCHAR(60),
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_notif_user FOREIGN KEY (recipient_user_id) REFERENCES users(id)
);

CREATE TABLE announcements (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(180) NOT NULL,
    content TEXT NOT NULL,
    target_role VARCHAR(50),
    target_department_id BIGINT NULL,
    published BOOLEAN NOT NULL DEFAULT FALSE,
    published_at TIMESTAMP NULL,
    expires_at TIMESTAMP NULL,
    created_by_user_id BIGINT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ann_dept FOREIGN KEY (target_department_id) REFERENCES departments(id),
    CONSTRAINT fk_ann_creator FOREIGN KEY (created_by_user_id) REFERENCES users(id)
);

CREATE TABLE hr_requests (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    employee_id BIGINT NOT NULL,
    category VARCHAR(60) NOT NULL,
    subject VARCHAR(180) NOT NULL,
    description TEXT NOT NULL,
    status VARCHAR(30) NOT NULL,
    resolution_notes TEXT,
    handled_by_user_id BIGINT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_hrr_emp FOREIGN KEY (employee_id) REFERENCES employees(id)
);

CREATE INDEX idx_notifications_user_read ON notifications(recipient_user_id, is_read, created_at);
CREATE INDEX idx_documents_emp_cat ON documents(employee_id, category_id);
CREATE INDEX idx_announcements_pub ON announcements(published, published_at);

-- V6: Immutable System Roles, Permissions & Document Category Taxonomies
-- Note: Zero sample employees, zero sample users, zero fake company policies.
-- First Super Admin and company profile are initialized through the Clean Setup Wizard.

INSERT INTO roles (code, name, description) VALUES
('SUPER_ADMIN', 'Super Administrator', 'Full system governance, security configuration, user provisioning, and audit visibility'),
('HR_MANAGER', 'HR Manager', 'Employee lifecycle, departments, recruitment, onboarding, attendance, leave, and HR reports'),
('DEPARTMENT_MANAGER', 'Department Manager', 'Team attendance, subordinate leave and correction approvals, and team performance reviews'),
('FINANCE_OFFICER', 'Finance / Payroll Officer', 'Salary structures, statutory payroll processing, approvals, locking, and payslip generation'),
('EMPLOYEE', 'Employee', 'Self-service profile, attendance check-in/out, leave requests, payslips, and personal documents'),
('RECRUITER', 'Recruiter', 'Job openings, candidate pipeline, interview scheduling, feedback, and onboarding handoff');

INSERT INTO permissions (code, module_name, description) VALUES
('USER_MANAGE', 'AUTH', 'Create, update, deactivate users and assign roles'),
('SYSTEM_CONFIG', 'SETTINGS', 'Manage system settings and security configurations'),
('AUDIT_VIEW', 'AUDIT', 'View immutable system audit logs'),
('DEPT_MANAGE', 'ORGANIZATION', 'Create, update, and deactivate departments and designations'),
('EMPLOYEE_READ_ALL', 'EMPLOYEE', 'View all employee records'),
('EMPLOYEE_READ_TEAM', 'EMPLOYEE', 'View assigned team employee records'),
('EMPLOYEE_WRITE', 'EMPLOYEE', 'Create, update, promote, and deactivate employees'),
('RECRUITMENT_MANAGE', 'RECRUITMENT', 'Manage job openings, candidates, applications, and interviews'),
('ONBOARDING_MANAGE', 'ONBOARDING', 'Manage employee onboarding workflows and activation'),
('ATTENDANCE_SELF', 'ATTENDANCE', 'Mark self check-in/check-out and view personal attendance'),
('ATTENDANCE_TEAM', 'ATTENDANCE', 'View team attendance and approve correction requests'),
('ATTENDANCE_ADMIN', 'ATTENDANCE', 'Manage attendance, shifts, holidays, and biometric devices'),
('LEAVE_SELF', 'LEAVE', 'Apply for leave and view personal leave balances'),
('LEAVE_APPROVE_TEAM', 'LEAVE', 'Approve or reject direct team leave requests'),
('LEAVE_POLICY_MANAGE', 'LEAVE', 'Configure leave types and leave policies'),
('PAYROLL_MANAGE', 'PAYROLL', 'Configure salary structures, process payroll, and generate payslips'),
('PAYROLL_APPROVE', 'PAYROLL', 'Approve and lock finalized payroll runs'),
('PAYSLIP_SELF', 'PAYROLL', 'View and download personal payslips'),
('PERFORMANCE_SELF', 'PERFORMANCE', 'Submit self-assessments and view personal goals'),
('PERFORMANCE_MANAGE', 'PERFORMANCE', 'Manage performance cycles and review team members'),
('DOCUMENT_SELF', 'DOCUMENT', 'View and download authorized personal documents'),
('DOCUMENT_MANAGE', 'DOCUMENT', 'Upload, categorize, and manage employee and policy documents'),
('ANNOUNCEMENT_MANAGE', 'ANNOUNCEMENT', 'Create and publish company announcements'),
('REPORT_HR', 'REPORT', 'Generate HR, attendance, leave, and turnover reports'),
('REPORT_PAYROLL', 'REPORT', 'Generate payroll and compensation reports');

-- Map SUPER_ADMIN to all permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p WHERE r.code = 'SUPER_ADMIN';

-- Map HR_MANAGER permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
    'DEPT_MANAGE','EMPLOYEE_READ_ALL','EMPLOYEE_WRITE','RECRUITMENT_MANAGE','ONBOARDING_MANAGE',
    'ATTENDANCE_SELF','ATTENDANCE_ADMIN','LEAVE_SELF','LEAVE_APPROVE_TEAM','LEAVE_POLICY_MANAGE',
    'PAYSLIP_SELF','PERFORMANCE_SELF','PERFORMANCE_MANAGE','DOCUMENT_SELF','DOCUMENT_MANAGE',
    'ANNOUNCEMENT_MANAGE','REPORT_HR'
) WHERE r.code = 'HR_MANAGER';

-- Map DEPARTMENT_MANAGER permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
    'EMPLOYEE_READ_TEAM','ATTENDANCE_SELF','ATTENDANCE_TEAM','LEAVE_SELF','LEAVE_APPROVE_TEAM',
    'PAYSLIP_SELF','PERFORMANCE_SELF','PERFORMANCE_MANAGE','DOCUMENT_SELF'
) WHERE r.code = 'DEPARTMENT_MANAGER';

-- Map FINANCE_OFFICER permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
    'PAYROLL_MANAGE','PAYROLL_APPROVE','PAYSLIP_SELF','ATTENDANCE_SELF','LEAVE_SELF',
    'DOCUMENT_SELF','REPORT_PAYROLL'
) WHERE r.code = 'FINANCE_OFFICER';

-- Map EMPLOYEE permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
    'ATTENDANCE_SELF','LEAVE_SELF','PAYSLIP_SELF','PERFORMANCE_SELF','DOCUMENT_SELF'
) WHERE r.code = 'EMPLOYEE';

-- Map RECRUITER permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
    'RECRUITMENT_MANAGE','ONBOARDING_MANAGE','ATTENDANCE_SELF','LEAVE_SELF',
    'PAYSLIP_SELF','PERFORMANCE_SELF','DOCUMENT_SELF'
) WHERE r.code = 'RECRUITER';

-- Structural document categories (taxonomy only, no employee files)
INSERT INTO document_categories (code, name, confidential, retention_days) VALUES
('IDENTITY', 'Identity Documents', TRUE, NULL),
('EDUCATION', 'Educational Certificates', TRUE, NULL),
('EXPERIENCE', 'Experience Certificates', TRUE, NULL),
('OFFER_LETTER', 'Offer Letters', TRUE, NULL),
('APPOINTMENT_LETTER', 'Appointment Letters', TRUE, NULL),
('AGREEMENT', 'Employee Agreements', TRUE, NULL),
('SALARY_DOC', 'Salary Documents', TRUE, 2920),
('PAYSLIP', 'Payslips', TRUE, 2920),
('POLICY', 'Company Policies', FALSE, NULL),
('OTHER_HR', 'Other HR Documents', TRUE, NULL);

package com.isolative.hrms.employee;

import com.isolative.hrms.audit.AuditLogService;
import com.isolative.hrms.auth.PasswordValidator;
import com.isolative.hrms.common.exception.BusinessRuleException;
import com.isolative.hrms.common.exception.ResourceNotFoundException;
import com.isolative.hrms.common.response.PageResponse;
import com.isolative.hrms.department.Department;
import com.isolative.hrms.department.DepartmentRepository;
import com.isolative.hrms.designation.Designation;
import com.isolative.hrms.designation.DesignationRepository;
import com.isolative.hrms.role.Role;
import com.isolative.hrms.role.RoleRepository;
import com.isolative.hrms.security.CurrentUser;
import com.isolative.hrms.user.SystemSetting;
import com.isolative.hrms.user.SystemSettingRepository;
import com.isolative.hrms.user.User;
import com.isolative.hrms.user.UserRepository;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVParser;
import org.apache.commons.csv.CSVRecord;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.Year;
import java.util.*;

@Service
public class EmployeeService {
    private final EmployeeRepository employeeRepository;
    private final DepartmentRepository departmentRepository;
    private final DesignationRepository designationRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final SystemSettingRepository settingRepository;
    private final EmployeeSubRepositories.ContactRepository contactRepository;
    private final EmployeeSubRepositories.EducationRepository educationRepository;
    private final EmployeeSubRepositories.ExperienceRepository experienceRepository;
    private final EmployeeSubRepositories.LifecycleRepository lifecycleRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditLogService auditLogService;
    private final CurrentUser currentUser;

    public EmployeeService(EmployeeRepository employeeRepository,
                           DepartmentRepository departmentRepository,
                           DesignationRepository designationRepository,
                           UserRepository userRepository,
                           RoleRepository roleRepository,
                           SystemSettingRepository settingRepository,
                           EmployeeSubRepositories.ContactRepository contactRepository,
                           EmployeeSubRepositories.EducationRepository educationRepository,
                           EmployeeSubRepositories.ExperienceRepository experienceRepository,
                           EmployeeSubRepositories.LifecycleRepository lifecycleRepository,
                           PasswordEncoder passwordEncoder,
                           AuditLogService auditLogService,
                           CurrentUser currentUser) {
        this.employeeRepository = employeeRepository;
        this.departmentRepository = departmentRepository;
        this.designationRepository = designationRepository;
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.settingRepository = settingRepository;
        this.contactRepository = contactRepository;
        this.educationRepository = educationRepository;
        this.experienceRepository = experienceRepository;
        this.lifecycleRepository = lifecycleRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditLogService = auditLogService;
        this.currentUser = currentUser;
    }

    @Transactional(readOnly = true)
    public PageResponse<EmployeeDtos.EmployeeSummaryDto> listEmployees(
            Long deptId, String status, boolean activeOnly, String q, int page, int size, String sortBy, String sortDir
    ) {
        Sort sort = Sort.by("desc".equalsIgnoreCase(sortDir) ? Sort.Direction.DESC : Sort.Direction.ASC,
                switch (sortBy == null ? "" : sortBy) {
                    case "employeeCode" -> "employeeCode";
                    case "joiningDate" -> "joiningDate";
                    default -> "fullName";
                });
        PageRequest pageable = PageRequest.of(page, Math.min(size, 100), sort);
        String cleanQ = (q == null || q.isBlank()) ? null : q.trim();
        String cleanStatus = (status == null || status.isBlank()) ? null : status.trim().toUpperCase();

        if (currentUser.hasAnyRole("SUPER_ADMIN", "HR_MANAGER", "FINANCE_OFFICER")) {
            Page<Employee> result = employeeRepository.searchEmployees(deptId, cleanStatus, activeOnly, cleanQ, pageable);
            return PageResponse.from(result.map(this::toSummary));
        }

        if (currentUser.hasRole("DEPARTMENT_MANAGER")) {
            Employee manager = employeeRepository.findByUserId(currentUser.get().getId())
                    .orElseThrow(() -> new AccessDeniedException("Manager profile is not linked to an employee record."));
            List<Long> headedDeptIds = departmentRepository.findByHeadEmployeeId(manager.getId())
                    .stream().map(Department::getId).toList();
            List<Long> deptIds = headedDeptIds.isEmpty() ? List.of(-1L) : headedDeptIds;
            return PageResponse.from(employeeRepository.searchTeamEmployees(manager.getId(), deptIds, cleanQ, pageable)
                    .map(this::toSummary));
        }

        throw new AccessDeniedException("Unauthorized employee directory access.");
    }

    @Transactional(readOnly = true)
    public EmployeeDtos.EmployeeDetailDto getEmployee(Long id) {
        Employee emp = employeeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        enforceReadAccess(emp);
        return toDetail(emp, isPayrollOrHrAuthorized());
    }

    @Transactional(readOnly = true)
    public EmployeeDtos.EmployeeDetailDto getMyProfile() {
        Employee emp = employeeRepository.findByUserId(currentUser.get().getId())
                .orElseThrow(() -> new ResourceNotFoundException("No employee record is linked to your user account."));
        return toDetail(emp, true);
    }

    @Transactional
    public EmployeeDtos.EmployeeDetailDto createEmployee(EmployeeDtos.CreateEmployeeRequest req) {
        String email = req.email().trim().toLowerCase();
        if (employeeRepository.existsByEmail(email)) {
            throw new BusinessRuleException("An employee with email " + email + " already exists.");
        }

        Employee emp = new Employee();
        emp.setEmployeeCode(generateNextEmployeeCode());
        emp.setFirstName(req.firstName().trim());
        emp.setLastName(req.lastName().trim());
        emp.setFullName(emp.getFirstName() + " " + emp.getLastName());
        emp.setDateOfBirth(req.dateOfBirth());
        emp.setGender(req.gender());
        emp.setPhone(req.phone());
        emp.setEmail(email);
        emp.setResidentialAddress(req.residentialAddress());
        emp.setJoiningDate(req.joiningDate());
        emp.setEmploymentType(req.employmentType().trim().toUpperCase());
        emp.setEmploymentStatus("ACTIVE");
        emp.setWorkLocation(req.workLocation());
        emp.setEmployeeCategory(req.employeeCategory());
        emp.setBankName(req.bankName());
        emp.setBankAccountNumber(req.bankAccountNumber());
        emp.setIfscCode(req.ifscCode());
        emp.setPanNumber(req.panNumber());
        emp.setUanNumber(req.uanNumber());
        emp.setEsicNumber(req.esicNumber());
        emp.setActive(true);

        if (req.departmentId() != null) {
            emp.setDepartment(departmentRepository.findById(req.departmentId())
                    .orElseThrow(() -> new ResourceNotFoundException("Department not found")));
        }
        if (req.designationId() != null) {
            emp.setDesignation(designationRepository.findById(req.designationId())
                    .orElseThrow(() -> new ResourceNotFoundException("Designation not found")));
        }
        if (req.reportingManagerId() != null) {
            emp.setReportingManager(employeeRepository.findById(req.reportingManagerId())
                    .orElseThrow(() -> new ResourceNotFoundException("Reporting manager not found")));
        }

        if (req.createUserAccount()) {
            String username = (req.username() != null && !req.username().isBlank())
                    ? req.username().trim().toLowerCase() : email;
            if (userRepository.existsByUsername(username) || userRepository.existsByEmail(email)) {
                throw new BusinessRuleException("User account already exists for username/email.");
            }
            String pwd = req.initialPassword();
            PasswordValidator.validate(pwd);
            String roleCode = (req.roleCode() == null || req.roleCode().isBlank()) ? "EMPLOYEE" : req.roleCode().trim().toUpperCase();
            if ("SUPER_ADMIN".equals(roleCode) && !currentUser.hasRole("SUPER_ADMIN")) {
                throw new AccessDeniedException("Only Super Admin can provision another Super Admin account.");
            }
            Role role = roleRepository.findByCode(roleCode)
                    .orElseThrow(() -> new BusinessRuleException("Invalid role code: " + roleCode));

            User user = new User();
            user.setUsername(username);
            user.setEmail(email);
            user.setFullName(emp.getFullName());
            user.setPasswordHash(passwordEncoder.encode(pwd));
            user.setActive(true);
            user.setMustChangePassword(true);
            user.setRoles(Set.of(role));
            emp.setUser(userRepository.save(user));
        }

        Employee saved = employeeRepository.save(emp);
        var actor = currentUser.get();
        recordLifecycle(saved, "HIRED", null, saved.getEmployeeCode(), "Employee created", saved.getJoiningDate(), actor.getUsername());
        auditLogService.record(actor.getId(), actor.getUsername(), "EMPLOYEE_CREATED", "EMPLOYEE",
                String.valueOf(saved.getId()), "Created employee " + saved.getEmployeeCode() + " (" + saved.getFullName() + ")");
        return toDetail(saved, true);
    }

    @Transactional
    public EmployeeDtos.EmployeeDetailDto updateEmployee(Long id, EmployeeDtos.UpdateEmployeeRequest req) {
        Employee emp = employeeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        emp.setFirstName(req.firstName().trim());
        emp.setLastName(req.lastName().trim());
        emp.setFullName(emp.getFirstName() + " " + emp.getLastName());
        emp.setDateOfBirth(req.dateOfBirth());
        emp.setGender(req.gender());
        emp.setPhone(req.phone());
        emp.setResidentialAddress(req.residentialAddress());
        emp.setEmploymentType(req.employmentType().trim().toUpperCase());
        emp.setEmploymentStatus(req.employmentStatus().trim().toUpperCase());
        emp.setWorkLocation(req.workLocation());
        emp.setEmployeeCategory(req.employeeCategory());
        emp.setBankName(req.bankName());
        emp.setBankAccountNumber(req.bankAccountNumber());
        emp.setIfscCode(req.ifscCode());
        emp.setPanNumber(req.panNumber());
        emp.setUanNumber(req.uanNumber());
        emp.setEsicNumber(req.esicNumber());

        emp.setDepartment(req.departmentId() == null ? null :
                departmentRepository.findById(req.departmentId())
                        .orElseThrow(() -> new ResourceNotFoundException("Department not found")));
        emp.setDesignation(req.designationId() == null ? null :
                designationRepository.findById(req.designationId())
                        .orElseThrow(() -> new ResourceNotFoundException("Designation not found")));
        emp.setReportingManager(req.reportingManagerId() == null ? null :
                employeeRepository.findById(req.reportingManagerId())
                        .orElseThrow(() -> new ResourceNotFoundException("Reporting manager not found")));

        Employee saved = employeeRepository.save(emp);
        var actor = currentUser.get();
        auditLogService.record(actor.getId(), actor.getUsername(), "EMPLOYEE_UPDATED", "EMPLOYEE",
                String.valueOf(saved.getId()), "Updated employee record " + saved.getEmployeeCode());
        return toDetail(saved, true);
    }

    @Transactional
    public EmployeeDtos.EmployeeDetailDto updateMyProfile(EmployeeDtos.SelfUpdateProfileRequest req) {
        Employee emp = employeeRepository.findByUserId(currentUser.get().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Employee profile not found"));
        emp.setPhone(req.phone());
        emp.setResidentialAddress(req.residentialAddress());
        Employee saved = employeeRepository.save(emp);
        var actor = currentUser.get();
        auditLogService.record(actor.getId(), actor.getUsername(), "EMPLOYEE_SELF_UPDATED", "EMPLOYEE",
                String.valueOf(saved.getId()), "Employee updated personal contact details.");
        return toDetail(saved, true);
    }

    @Transactional
    public EmployeeDtos.EmployeeDetailDto promoteOrTransfer(Long id, EmployeeDtos.PromoteTransferRequest req) {
        Employee emp = employeeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        var actor = currentUser.get();

        if (req.departmentId() != null) {
            Department newDept = departmentRepository.findById(req.departmentId())
                    .orElseThrow(() -> new ResourceNotFoundException("Department not found"));
            String prev = emp.getDepartment() != null ? emp.getDepartment().getName() : "None";
            emp.setDepartment(newDept);
            recordLifecycle(emp, "DEPARTMENT_CHANGE", prev, newDept.getName(), req.remarks(), req.effectiveDate(), actor.getUsername());
        }
        if (req.designationId() != null) {
            Designation newDesig = designationRepository.findById(req.designationId())
                    .orElseThrow(() -> new ResourceNotFoundException("Designation not found"));
            String prev = emp.getDesignation() != null ? emp.getDesignation().getTitle() : "None";
            emp.setDesignation(newDesig);
            recordLifecycle(emp, "DESIGNATION_PROMOTION", prev, newDesig.getTitle(), req.remarks(), req.effectiveDate(), actor.getUsername());
        }
        if (req.reportingManagerId() != null) {
            if (Objects.equals(req.reportingManagerId(), emp.getId())) {
                throw new BusinessRuleException("An employee cannot report to themselves.");
            }
            Employee newMgr = employeeRepository.findById(req.reportingManagerId())
                    .orElseThrow(() -> new ResourceNotFoundException("Manager not found"));
            String prev = emp.getReportingManager() != null ? emp.getReportingManager().getFullName() : "None";
            emp.setReportingManager(newMgr);
            recordLifecycle(emp, "MANAGER_ASSIGNED", prev, newMgr.getFullName(), req.remarks(), req.effectiveDate(), actor.getUsername());
        }

        Employee saved = employeeRepository.save(emp);
        auditLogService.record(actor.getId(), actor.getUsername(), "EMPLOYEE_LIFECYCLE_UPDATED", "EMPLOYEE",
                String.valueOf(saved.getId()), req.remarks());
        return toDetail(saved, true);
    }

    @Transactional
    public void deactivateEmployee(Long id, String reason) {
        Employee emp = employeeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        emp.setActive(false);
        emp.setEmploymentStatus("INACTIVE");
        emp.setDeactivatedAt(Instant.now());
        if (emp.getUser() != null) {
            emp.getUser().setActive(false);
            userRepository.save(emp.getUser());
        }
        employeeRepository.save(emp);

        var actor = currentUser.get();
        recordLifecycle(emp, "DEACTIVATED", "ACTIVE", "INACTIVE", reason, LocalDate.now(), actor.getUsername());
        auditLogService.record(actor.getId(), actor.getUsername(), "EMPLOYEE_DEACTIVATED", "EMPLOYEE",
                String.valueOf(emp.getId()), "Deactivated employee " + emp.getEmployeeCode() + ": " + reason);
    }

    @Transactional
    public EmployeeDtos.ContactDto addContact(Long employeeId, EmployeeDtos.ContactRequest req) {
        Employee emp = employeeRepository.findById(employeeId).orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        enforceWriteOrSelfAccess(emp);
        EmployeeContact c = new EmployeeContact();
        c.setEmployee(emp);
        c.setContactName(req.contactName().trim());
        c.setRelationship(req.relationship().trim());
        c.setPhone(req.phone().trim());
        c.setAlternatePhone(req.alternatePhone());
        c.setEmail(req.email());
        c.setEmergency(req.emergency());
        EmployeeContact saved = contactRepository.save(c);
        return new EmployeeDtos.ContactDto(saved.getId(), saved.getContactName(), saved.getRelationship(),
                saved.getPhone(), saved.getAlternatePhone(), saved.getEmail(), saved.isEmergency());
    }

    @Transactional
    public EmployeeDtos.EducationDto addEducation(Long employeeId, EmployeeDtos.EducationRequest req) {
        Employee emp = employeeRepository.findById(employeeId).orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        EmployeeEducation ed = new EmployeeEducation();
        ed.setEmployee(emp);
        ed.setDegree(req.degree().trim());
        ed.setInstitution(req.institution().trim());
        ed.setSpecialization(req.specialization());
        ed.setPassingYear(req.passingYear());
        ed.setGradePercentage(req.gradePercentage());
        EmployeeEducation saved = educationRepository.save(ed);
        return new EmployeeDtos.EducationDto(saved.getId(), saved.getDegree(), saved.getInstitution(),
                saved.getSpecialization(), saved.getPassingYear(), saved.getGradePercentage());
    }

    @Transactional
    public EmployeeDtos.ExperienceDto addExperience(Long employeeId, EmployeeDtos.ExperienceRequest req) {
        Employee emp = employeeRepository.findById(employeeId).orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        EmployeeExperience ex = new EmployeeExperience();
        ex.setEmployee(emp);
        ex.setCompanyName(req.companyName().trim());
        ex.setJobTitle(req.jobTitle().trim());
        ex.setStartDate(req.startDate());
        ex.setEndDate(req.endDate());
        ex.setResponsibilities(req.responsibilities());
        EmployeeExperience saved = experienceRepository.save(ex);
        return new EmployeeDtos.ExperienceDto(saved.getId(), saved.getCompanyName(), saved.getJobTitle(),
                saved.getStartDate(), saved.getEndDate(), saved.getResponsibilities());
    }

    @Transactional
    public EmployeeDtos.CsvImportResult importCsv(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BusinessRuleException("Please upload a non-empty CSV file.");
        }
        int total = 0;
        int imported = 0;
        List<String> errors = new ArrayList<>();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8));
             CSVParser parser = CSVFormat.DEFAULT.builder().setHeader().setSkipHeaderRecord(true).setTrim(true).build().parse(reader)) {
            for (CSVRecord record : parser) {
                total++;
                try {
                    String firstName = record.get("firstName");
                    String lastName = record.get("lastName");
                    String email = record.get("email").toLowerCase();
                    LocalDate joiningDate = LocalDate.parse(record.get("joiningDate"));
                    String employmentType = record.isMapped("employmentType") ? record.get("employmentType") : "FULL_TIME";
                    String phone = record.isMapped("phone") ? record.get("phone") : null;
                    String deptCode = record.isMapped("departmentCode") ? record.get("departmentCode") : null;

                    if (employeeRepository.existsByEmail(email)) {
                        errors.add("Row " + total + ": Duplicate email " + email);
                        continue;
                    }
                    Long deptId = null;
                    if (deptCode != null && !deptCode.isBlank()) {
                        deptId = departmentRepository.findByCode(deptCode.trim().toUpperCase())
                                .map(Department::getId)
                                .orElseThrow(() -> new BusinessRuleException("Unknown department code " + deptCode));
                    }
                    createEmployee(new EmployeeDtos.CreateEmployeeRequest(
                            firstName, lastName, null, null, phone, email, null, joiningDate,
                            deptId, null, null, employmentType, null, null,
                            null, null, null, null, null, null,
                            false, null, null, null
                    ));
                    imported++;
                } catch (Exception rowEx) {
                    errors.add("Row " + total + ": " + rowEx.getMessage());
                }
            }
        } catch (Exception e) {
            throw new BusinessRuleException("Failed to parse CSV file: " + e.getMessage());
        }
        return new EmployeeDtos.CsvImportResult(total, imported, errors);
    }

    private synchronized String generateNextEmployeeCode() {
        String prefix = settingRepository.findBySettingKey("company.employee_id_prefix")
                .map(SystemSetting::getSettingValue).orElse("IEPL");
        int year = Year.now().getValue();
        long seq = employeeRepository.count() + 1;
        String candidate = String.format("%s-%d-%04d", prefix, year, seq);
        while (employeeRepository.existsByEmployeeCode(candidate)) {
            seq++;
            candidate = String.format("%s-%d-%04d", prefix, year, seq);
        }
        return candidate;
    }

    private void recordLifecycle(Employee emp, String type, String prev, String next, String remarks, LocalDate date, String by) {
        EmployeeLifecycleHistory h = new EmployeeLifecycleHistory();
        h.setEmployee(emp);
        h.setEventType(type);
        h.setPreviousValue(prev);
        h.setNewValue(next);
        h.setRemarks(remarks);
        h.setEffectiveDate(date);
        h.setRecordedBy(by);
        lifecycleRepository.save(h);
    }

    private void enforceReadAccess(Employee target) {
        if (currentUser.hasAnyRole("SUPER_ADMIN", "HR_MANAGER")) return;
        Long uid = currentUser.get().getId();
        if (target.getUser() != null && Objects.equals(target.getUser().getId(), uid)) return;
        if (currentUser.hasRole("DEPARTMENT_MANAGER")) {
            Employee mgr = employeeRepository.findByUserId(uid).orElse(null);
            if (mgr != null && target.getReportingManager() != null && Objects.equals(target.getReportingManager().getId(), mgr.getId())) {
                return;
            }
            if (mgr != null && target.getDepartment() != null && Objects.equals(target.getDepartment().getHeadEmployeeId(), mgr.getId())) {
                return;
            }
        }
        if (currentUser.hasRole("FINANCE_OFFICER")) return;
        throw new AccessDeniedException("You are not authorized to access this employee profile.");
    }

    private void enforceWriteOrSelfAccess(Employee target) {
        if (currentUser.hasAnyRole("SUPER_ADMIN", "HR_MANAGER")) return;
        Long uid = currentUser.get().getId();
        if (target.getUser() != null && Objects.equals(target.getUser().getId(), uid)) return;
        throw new AccessDeniedException("You are not authorized to modify this employee profile.");
    }

    private boolean isPayrollOrHrAuthorized() {
        return currentUser.hasAnyRole("SUPER_ADMIN", "HR_MANAGER", "FINANCE_OFFICER");
    }

    public EmployeeDtos.EmployeeSummaryDto toSummary(Employee e) {
        return new EmployeeDtos.EmployeeSummaryDto(
                e.getId(), e.getEmployeeCode(), e.getFullName(), e.getEmail(), e.getPhone(),
                e.getDepartment() != null ? e.getDepartment().getId() : null,
                e.getDepartment() != null ? e.getDepartment().getName() : null,
                e.getDesignation() != null ? e.getDesignation().getId() : null,
                e.getDesignation() != null ? e.getDesignation().getTitle() : null,
                e.getReportingManager() != null ? e.getReportingManager().getId() : null,
                e.getReportingManager() != null ? e.getReportingManager().getFullName() : null,
                e.getJoiningDate(), e.getEmploymentType(), e.getEmploymentStatus(),
                e.getWorkLocation(), e.isActive()
        );
    }

    private EmployeeDtos.EmployeeDetailDto toDetail(Employee e, boolean includeFinancial) {
        Long id = e.getId();
        boolean isFinanceOnly = currentUser.hasRole("FINANCE_OFFICER") && !currentUser.hasAnyRole("SUPER_ADMIN", "HR_MANAGER");
        return new EmployeeDtos.EmployeeDetailDto(
                id, e.getEmployeeCode(), e.getUser() != null ? e.getUser().getId() : null,
                e.getFirstName(), e.getLastName(), e.getFullName(),
                isFinanceOnly ? null : e.getDateOfBirth(),
                isFinanceOnly ? null : e.getGender(),
                e.getPhone(), e.getEmail(),
                isFinanceOnly ? null : e.getResidentialAddress(),
                e.getJoiningDate(),
                e.getDepartment() != null ? e.getDepartment().getId() : null,
                e.getDepartment() != null ? e.getDepartment().getName() : null,
                e.getDesignation() != null ? e.getDesignation().getId() : null,
                e.getDesignation() != null ? e.getDesignation().getTitle() : null,
                e.getReportingManager() != null ? e.getReportingManager().getId() : null,
                e.getReportingManager() != null ? e.getReportingManager().getFullName() : null,
                e.getEmploymentType(), e.getEmploymentStatus(), e.getWorkLocation(), e.getEmployeeCategory(),
                includeFinancial ? e.getBankName() : null,
                includeFinancial ? e.getBankAccountNumber() : null,
                includeFinancial ? e.getIfscCode() : null,
                includeFinancial ? e.getPanNumber() : null,
                includeFinancial ? e.getUanNumber() : null,
                includeFinancial ? e.getEsicNumber() : null,
                e.isActive(),
                isFinanceOnly ? List.of() : contactRepository.findByEmployeeId(id).stream()
                        .map(c -> new EmployeeDtos.ContactDto(c.getId(), c.getContactName(), c.getRelationship(), c.getPhone(), c.getAlternatePhone(), c.getEmail(), c.isEmergency())).toList(),
                isFinanceOnly ? List.of() : educationRepository.findByEmployeeId(id).stream()
                        .map(ed -> new EmployeeDtos.EducationDto(ed.getId(), ed.getDegree(), ed.getInstitution(), ed.getSpecialization(), ed.getPassingYear(), ed.getGradePercentage())).toList(),
                isFinanceOnly ? List.of() : experienceRepository.findByEmployeeId(id).stream()
                        .map(ex -> new EmployeeDtos.ExperienceDto(ex.getId(), ex.getCompanyName(), ex.getJobTitle(), ex.getStartDate(), ex.getEndDate(), ex.getResponsibilities())).toList(),
                isFinanceOnly ? List.of() : lifecycleRepository.findByEmployeeIdOrderByEffectiveDateDescCreatedAtDesc(id).stream()
                        .map(h -> new EmployeeDtos.LifecycleDto(h.getId(), h.getEventType(), h.getPreviousValue(), h.getNewValue(), h.getRemarks(), h.getEffectiveDate(), h.getRecordedBy())).toList()
        );
    }
}

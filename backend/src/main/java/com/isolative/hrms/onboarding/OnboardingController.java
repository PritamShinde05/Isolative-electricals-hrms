package com.isolative.hrms.onboarding;

import com.isolative.hrms.audit.AuditLogService;
import com.isolative.hrms.common.exception.BusinessRuleException;
import com.isolative.hrms.common.exception.ResourceNotFoundException;
import com.isolative.hrms.common.response.ApiResponse;
import com.isolative.hrms.department.DepartmentRepository;
import com.isolative.hrms.designation.DesignationRepository;
import com.isolative.hrms.employee.EmployeeDtos;
import com.isolative.hrms.employee.EmployeeRepository;
import com.isolative.hrms.employee.EmployeeService;
import com.isolative.hrms.recruitment.RecruitmentRepositories;
import com.isolative.hrms.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/onboarding")
@PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','RECRUITER')")
public class OnboardingController {
    private final OnboardingRepositories.RecordRepository recordRepo;
    private final OnboardingRepositories.TaskRepository taskRepo;
    private final RecruitmentRepositories.CandidateRepository candidateRepo;
    private final DepartmentRepository departmentRepo;
    private final DesignationRepository designationRepo;
    private final EmployeeRepository employeeRepo;
    private final EmployeeService employeeService;
    private final AuditLogService auditLogService;
    private final CurrentUser currentUser;

    public OnboardingController(OnboardingRepositories.RecordRepository recordRepo,
                                OnboardingRepositories.TaskRepository taskRepo,
                                RecruitmentRepositories.CandidateRepository candidateRepo,
                                DepartmentRepository departmentRepo,
                                DesignationRepository designationRepo,
                                EmployeeRepository employeeRepo,
                                EmployeeService employeeService,
                                AuditLogService auditLogService,
                                CurrentUser currentUser) {
        this.recordRepo = recordRepo;
        this.taskRepo = taskRepo;
        this.candidateRepo = candidateRepo;
        this.departmentRepo = departmentRepo;
        this.designationRepo = designationRepo;
        this.employeeRepo = employeeRepo;
        this.employeeService = employeeService;
        this.auditLogService = auditLogService;
        this.currentUser = currentUser;
    }

    public record CreateOnboardingRequest(
            Long candidateId,
            @NotBlank String proposedFullName,
            @NotBlank @Email String proposedEmail,
            @NotNull Long departmentId,
            Long designationId,
            Long reportingManagerId,
            @NotNull LocalDate joiningDate,
            List<String> initialTasks
    ) {}

    public record TaskRequest(@NotBlank String taskTitle, @NotBlank String category, boolean mandatory) {}

    public record CompleteOnboardingRequest(
            @NotBlank String firstName,
            @NotBlank String lastName,
            String phone,
            String employmentType,
            @NotBlank String initialPassword
    ) {}

    public record OnboardingDto(
            Long id, String proposedFullName, String proposedEmail,
            Long departmentId, String departmentName,
            Long designationId, String designationTitle,
            LocalDate joiningDate, String status, Long employeeId,
            List<TaskDto> tasks
    ) {}

    public record TaskDto(Long id, String taskTitle, String category, boolean mandatory, boolean completed, String completedBy) {}

    @GetMapping
    @Transactional(readOnly = true)
    public ApiResponse<List<OnboardingDto>> list() {
        return ApiResponse.ok(recordRepo.findAllByOrderByCreatedAtDesc().stream().map(this::toDto).toList());
    }

    @PostMapping
    @Transactional
    public ApiResponse<OnboardingDto> initiate(@Valid @RequestBody CreateOnboardingRequest req) {
        OnboardingRecord rec = new OnboardingRecord();
        if (req.candidateId() != null) {
            rec.setCandidate(candidateRepo.findById(req.candidateId())
                    .orElseThrow(() -> new ResourceNotFoundException("Candidate not found")));
        }
        rec.setProposedFullName(req.proposedFullName().trim());
        rec.setProposedEmail(req.proposedEmail().trim().toLowerCase());
        rec.setDepartment(departmentRepo.findById(req.departmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Department not found")));
        if (req.designationId() != null) {
            rec.setDesignation(designationRepo.findById(req.designationId())
                    .orElseThrow(() -> new ResourceNotFoundException("Designation not found")));
        }
        if (req.reportingManagerId() != null) {
            rec.setReportingManager(employeeRepo.findById(req.reportingManagerId())
                    .orElseThrow(() -> new ResourceNotFoundException("Manager not found")));
        }
        rec.setJoiningDate(req.joiningDate());
        rec.setStatus("IN_PROGRESS");
        OnboardingRecord saved = recordRepo.save(rec);

        List<String> tasks = (req.initialTasks() == null || req.initialTasks().isEmpty())
                ? List.of("Verify Identity Documents", "Collect Educational & Experience Certificates", "Issue Offer & Appointment Letter")
                : req.initialTasks();
        for (String title : tasks) {
            OnboardingTask t = new OnboardingTask();
            t.setOnboardingRecord(saved);
            t.setTaskTitle(title);
            t.setCategory("DOCUMENTATION");
            t.setMandatory(true);
            taskRepo.save(t);
        }

        auditLogService.record(currentUser.get().getId(), currentUser.get().getUsername(),
                "ONBOARDING_INITIATED", "ONBOARDING", String.valueOf(saved.getId()),
                "Initiated onboarding for " + saved.getProposedFullName());
        return ApiResponse.ok("Onboarding initiated", toDto(saved));
    }

    @PostMapping("/{id}/tasks")
    @Transactional
    public ApiResponse<OnboardingDto> addTask(@PathVariable Long id, @Valid @RequestBody TaskRequest req) {
        OnboardingRecord rec = recordRepo.findById(id).orElseThrow(() -> new ResourceNotFoundException("Onboarding record not found"));
        OnboardingTask t = new OnboardingTask();
        t.setOnboardingRecord(rec);
        t.setTaskTitle(req.taskTitle().trim());
        t.setCategory(req.category().trim().toUpperCase());
        t.setMandatory(req.mandatory());
        taskRepo.save(t);
        return ApiResponse.ok("Task added", toDto(rec));
    }

    @PutMapping("/tasks/{taskId}/toggle")
    @Transactional
    public ApiResponse<TaskDto> toggleTask(@PathVariable Long taskId, @RequestParam boolean completed) {
        OnboardingTask task = taskRepo.findById(taskId).orElseThrow(() -> new ResourceNotFoundException("Task not found"));
        task.setCompleted(completed);
        task.setCompletedBy(completed ? currentUser.get().getUsername() : null);
        task.setCompletedAt(completed ? Instant.now() : null);
        OnboardingTask saved = taskRepo.save(task);
        return ApiResponse.ok("Task updated", new TaskDto(saved.getId(), saved.getTaskTitle(), saved.getCategory(),
                saved.isMandatory(), saved.isCompleted(), saved.getCompletedBy()));
    }

    @PostMapping("/{id}/complete")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    @Transactional
    public ApiResponse<OnboardingDto> complete(@PathVariable Long id, @Valid @RequestBody CompleteOnboardingRequest req) {
        OnboardingRecord rec = recordRepo.findById(id).orElseThrow(() -> new ResourceNotFoundException("Onboarding record not found"));
        if ("COMPLETED".equals(rec.getStatus())) {
            throw new BusinessRuleException("Onboarding is already completed.");
        }
        List<OnboardingTask> tasks = taskRepo.findByOnboardingRecordIdOrderByIdAsc(id);
        boolean missingMandatory = tasks.stream().anyMatch(t -> t.isMandatory() && !t.isCompleted());
        if (missingMandatory) {
            throw new BusinessRuleException("All mandatory onboarding checklist tasks must be completed before activating the employee.");
        }

        EmployeeDtos.EmployeeDetailDto createdEmp = employeeService.createEmployee(
                new EmployeeDtos.CreateEmployeeRequest(
                        req.firstName(), req.lastName(), null, null, req.phone(),
                        rec.getProposedEmail(), null, rec.getJoiningDate(),
                        rec.getDepartment().getId(),
                        rec.getDesignation() != null ? rec.getDesignation().getId() : null,
                        rec.getReportingManager() != null ? rec.getReportingManager().getId() : null,
                        req.employmentType() != null ? req.employmentType() : "FULL_TIME",
                        null, null, null, null, null, null, null, null,
                        true, rec.getProposedEmail(), req.initialPassword(), "EMPLOYEE"
                )
        );
        rec.setEmployee(employeeRepo.findById(createdEmp.id()).orElse(null));
        rec.setStatus("COMPLETED");
        rec.setCompletedAt(Instant.now());
        OnboardingRecord saved = recordRepo.save(rec);

        auditLogService.record(currentUser.get().getId(), currentUser.get().getUsername(),
                "ONBOARDING_COMPLETED", "ONBOARDING", String.valueOf(saved.getId()),
                "Completed onboarding and provisioned employee " + createdEmp.employeeCode());
        return ApiResponse.ok("Onboarding completed and employee account activated", toDto(saved));
    }

    private OnboardingDto toDto(OnboardingRecord r) {
        List<TaskDto> tasks = taskRepo.findByOnboardingRecordIdOrderByIdAsc(r.getId()).stream()
                .map(t -> new TaskDto(t.getId(), t.getTaskTitle(), t.getCategory(), t.isMandatory(), t.isCompleted(), t.getCompletedBy()))
                .toList();
        return new OnboardingDto(
                r.getId(), r.getProposedFullName(), r.getProposedEmail(),
                r.getDepartment().getId(), r.getDepartment().getName(),
                r.getDesignation() != null ? r.getDesignation().getId() : null,
                r.getDesignation() != null ? r.getDesignation().getTitle() : null,
                r.getJoiningDate(), r.getStatus(),
                r.getEmployee() != null ? r.getEmployee().getId() : null,
                tasks
        );
    }
}

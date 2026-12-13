package com.isolative.hrms.recruitment;

import com.isolative.hrms.audit.AuditLogService;
import com.isolative.hrms.common.exception.BusinessRuleException;
import com.isolative.hrms.common.exception.ResourceNotFoundException;
import com.isolative.hrms.common.response.ApiResponse;
import com.isolative.hrms.common.response.PageResponse;
import com.isolative.hrms.department.DepartmentRepository;
import com.isolative.hrms.designation.DesignationRepository;
import com.isolative.hrms.document.FileVaultService;
import com.isolative.hrms.employee.EmployeeRepository;
import com.isolative.hrms.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api")
public class RecruitmentController {
    private static final Map<String, Set<String>> ALLOWED_TRANSITIONS = Map.of(
            "SUBMITTED", Set.of("UNDER_REVIEW", "SHORTLISTED", "REJECTED"),
            "UNDER_REVIEW", Set.of("SHORTLISTED", "INTERVIEW_SCHEDULED", "REJECTED"),
            "SHORTLISTED", Set.of("INTERVIEW_SCHEDULED", "SELECTED", "REJECTED"),
            "INTERVIEW_SCHEDULED", Set.of("SELECTED", "REJECTED"),
            "SELECTED", Set.of(),
            "REJECTED", Set.of()
    );

    private final RecruitmentRepositories.JobOpeningRepository jobRepo;
    private final RecruitmentRepositories.CandidateRepository candidateRepo;
    private final RecruitmentRepositories.ApplicationRepository applicationRepo;
    private final RecruitmentRepositories.InterviewRepository interviewRepo;
    private final DepartmentRepository departmentRepo;
    private final DesignationRepository designationRepo;
    private final EmployeeRepository employeeRepo;
    private final FileVaultService fileVaultService;
    private final AuditLogService auditLogService;
    private final CurrentUser currentUser;

    public RecruitmentController(RecruitmentRepositories.JobOpeningRepository jobRepo,
                                 RecruitmentRepositories.CandidateRepository candidateRepo,
                                 RecruitmentRepositories.ApplicationRepository applicationRepo,
                                 RecruitmentRepositories.InterviewRepository interviewRepo,
                                 DepartmentRepository departmentRepo,
                                 DesignationRepository designationRepo,
                                 EmployeeRepository employeeRepo,
                                 FileVaultService fileVaultService,
                                 AuditLogService auditLogService,
                                 CurrentUser currentUser) {
        this.jobRepo = jobRepo;
        this.candidateRepo = candidateRepo;
        this.applicationRepo = applicationRepo;
        this.interviewRepo = interviewRepo;
        this.departmentRepo = departmentRepo;
        this.designationRepo = designationRepo;
        this.employeeRepo = employeeRepo;
        this.fileVaultService = fileVaultService;
        this.auditLogService = auditLogService;
        this.currentUser = currentUser;
    }

    public record JobRequest(
            @NotBlank String jobCode, @NotBlank String title, @NotBlank String description,
            String requiredSkills, String educationalQualification, @Min(0) int minExperienceYears,
            Integer maxExperienceYears, @Min(1) int vacancies, @NotBlank String employmentType,
            @NotNull Long departmentId, Long designationId, LocalDate applicationDeadline
    ) {}

    public record JobDto(
            Long id, String jobCode, String title, String description, String requiredSkills,
            String educationalQualification, int minExperienceYears, Integer maxExperienceYears,
            int vacancies, String employmentType, Long departmentId, String departmentName,
            Long designationId, String designationTitle, String status, LocalDate applicationDeadline
    ) {}

    public record CandidateRequest(
            @NotBlank String fullName, @NotBlank @Email String email, @NotBlank String phone,
            String highestQualification, BigDecimal totalExperienceYears, String currentCompany, String skills
    ) {}

    public record ApplicationRequest(@NotNull Long jobOpeningId, @NotNull Long candidateId, String source, String notes) {}

    public record ApplicationDto(
            Long id, Long jobOpeningId, String jobTitle, Long candidateId, String candidateName,
            String candidateEmail, String candidatePhone, String resumeOriginalName,
            String status, String source, String notes, Instant appliedAt
    ) {}

    public record InterviewRequest(
            @NotNull Long applicationId, @NotBlank String roundName, Long interviewerEmployeeId,
            @NotNull Instant scheduledAt, @NotBlank String mode, String locationOrLink
    ) {}

    public record InterviewFeedbackRequest(@NotNull Integer rating, @NotBlank String feedback, @NotBlank String status) {}

    @GetMapping("/jobs")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','RECRUITER','DEPARTMENT_MANAGER')")
    @Transactional(readOnly = true)
    public ApiResponse<List<JobDto>> listJobs() {
        return ApiResponse.ok(jobRepo.findAllByOrderByCreatedAtDesc().stream().map(this::toJobDto).toList());
    }

    @PostMapping("/jobs")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','RECRUITER')")
    @Transactional
    public ApiResponse<JobDto> createJob(@Valid @RequestBody JobRequest req) {
        String code = req.jobCode().trim().toUpperCase();
        if (jobRepo.existsByJobCode(code)) throw new BusinessRuleException("Job code already exists: " + code);
        JobOpening j = new JobOpening();
        j.setJobCode(code);
        j.setTitle(req.title().trim());
        j.setDescription(req.description().trim());
        j.setRequiredSkills(req.requiredSkills());
        j.setEducationalQualification(req.educationalQualification());
        j.setMinExperienceYears(req.minExperienceYears());
        j.setMaxExperienceYears(req.maxExperienceYears());
        j.setVacancies(req.vacancies());
        j.setEmploymentType(req.employmentType().trim().toUpperCase());
        j.setDepartment(departmentRepo.findById(req.departmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Department not found")));
        if (req.designationId() != null) {
            j.setDesignation(designationRepo.findById(req.designationId())
                    .orElseThrow(() -> new ResourceNotFoundException("Designation not found")));
        }
        j.setApplicationDeadline(req.applicationDeadline());
        j.setStatus("OPEN");
        j.setCreatedByUserId(currentUser.get().getId());
        JobOpening saved = jobRepo.save(j);
        auditLogService.record(currentUser.get().getId(), currentUser.get().getUsername(), "JOB_CREATED",
                "JOB_OPENING", String.valueOf(saved.getId()), "Created job opening " + saved.getJobCode());
        return ApiResponse.ok("Job opening created", toJobDto(saved));
    }

    @PutMapping("/jobs/{id}/status")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','RECRUITER')")
    @Transactional
    public ApiResponse<JobDto> updateJobStatus(@PathVariable Long id, @RequestParam String status) {
        JobOpening j = jobRepo.findById(id).orElseThrow(() -> new ResourceNotFoundException("Job opening not found"));
        j.setStatus(status.trim().toUpperCase());
        return ApiResponse.ok("Job status updated", toJobDto(jobRepo.save(j)));
    }

    @GetMapping("/candidates")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','RECRUITER')")
    @Transactional(readOnly = true)
    public ApiResponse<PageResponse<Candidate>> listCandidates(
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        String cleanQ = (q == null || q.isBlank()) ? null : q.trim();
        return ApiResponse.ok(PageResponse.from(candidateRepo.search(cleanQ, PageRequest.of(page, Math.min(size, 100)))));
    }

    @PostMapping("/candidates")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','RECRUITER')")
    @Transactional
    public ApiResponse<Candidate> createCandidate(@Valid @RequestBody CandidateRequest req) {
        String email = req.email().trim().toLowerCase();
        if (candidateRepo.findByEmail(email).isPresent()) {
            throw new BusinessRuleException("Candidate with email already exists: " + email);
        }
        Candidate c = new Candidate();
        c.setFullName(req.fullName().trim());
        c.setEmail(email);
        c.setPhone(req.phone().trim());
        c.setHighestQualification(req.highestQualification());
        c.setTotalExperienceYears(req.totalExperienceYears() != null ? req.totalExperienceYears() : BigDecimal.ZERO);
        c.setCurrentCompany(req.currentCompany());
        c.setSkills(req.skills());
        return ApiResponse.ok("Candidate created", candidateRepo.save(c));
    }

    @PostMapping("/candidates/{id}/resume")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','RECRUITER')")
    @Transactional
    public ApiResponse<Candidate> uploadResume(@PathVariable Long id, @RequestParam("file") MultipartFile file) {
        Candidate c = candidateRepo.findById(id).orElseThrow(() -> new ResourceNotFoundException("Candidate not found"));
        var stored = fileVaultService.store(file, "resumes");
        c.setResumeStoragePath(stored.relativePath());
        c.setResumeOriginalName(stored.originalName());
        return ApiResponse.ok("Resume uploaded", candidateRepo.save(c));
    }

    @GetMapping("/candidates/{id}/resume")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','RECRUITER')")
    @Transactional(readOnly = true)
    public ResponseEntity<Resource> downloadResume(@PathVariable Long id) {
        Candidate c = candidateRepo.findById(id).orElseThrow(() -> new ResourceNotFoundException("Candidate not found"));
        if (c.getResumeStoragePath() == null) throw new ResourceNotFoundException("Resume not uploaded");
        Resource resource = fileVaultService.loadAsResource(c.getResumeStoragePath());
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + c.getResumeOriginalName() + "\"")
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(resource);
    }

    @GetMapping("/applications")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','RECRUITER')")
    @Transactional(readOnly = true)
    public ApiResponse<List<ApplicationDto>> listApplications(@RequestParam(required = false) Long jobOpeningId) {
        List<Application> apps = jobOpeningId != null
                ? applicationRepo.findByJobOpeningIdOrderByAppliedAtDesc(jobOpeningId)
                : applicationRepo.findAllByOrderByAppliedAtDesc();
        return ApiResponse.ok(apps.stream().map(this::toAppDto).toList());
    }

    @PostMapping("/applications")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','RECRUITER')")
    @Transactional
    public ApiResponse<ApplicationDto> apply(@Valid @RequestBody ApplicationRequest req) {
        if (applicationRepo.existsByJobOpeningIdAndCandidateId(req.jobOpeningId(), req.candidateId())) {
            throw new BusinessRuleException("Candidate has already applied to this job opening.");
        }
        JobOpening job = jobRepo.findById(req.jobOpeningId()).orElseThrow(() -> new ResourceNotFoundException("Job not found"));
        if (!"OPEN".equals(job.getStatus())) {
            throw new BusinessRuleException("Cannot submit application to a non-open job requisition.");
        }
        Candidate candidate = candidateRepo.findById(req.candidateId()).orElseThrow(() -> new ResourceNotFoundException("Candidate not found"));
        Application a = new Application();
        a.setJobOpening(job);
        a.setCandidate(candidate);
        a.setStatus("SUBMITTED");
        a.setSource(req.source());
        a.setNotes(req.notes());
        a.setUpdatedBy(currentUser.get().getUsername());
        return ApiResponse.ok("Application submitted", toAppDto(applicationRepo.save(a)));
    }

    @PutMapping("/applications/{id}/status")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','RECRUITER')")
    @Transactional
    public ApiResponse<ApplicationDto> transitionApplication(@PathVariable Long id,
                                                             @RequestParam String status,
                                                             @RequestParam(required = false) String notes) {
        Application app = applicationRepo.findById(id).orElseThrow(() -> new ResourceNotFoundException("Application not found"));
        String target = status.trim().toUpperCase();
        Set<String> allowed = ALLOWED_TRANSITIONS.getOrDefault(app.getStatus(), Set.of());
        if (!allowed.contains(target)) {
            throw new BusinessRuleException("Invalid recruitment status transition from " + app.getStatus() + " to " + target);
        }
        app.setStatus(target);
        if (notes != null && !notes.isBlank()) app.setNotes(notes);
        app.setUpdatedBy(currentUser.get().getUsername());
        Application saved = applicationRepo.save(app);

        auditLogService.record(currentUser.get().getId(), currentUser.get().getUsername(),
                "APPLICATION_STAGE_CHANGED", "APPLICATION", String.valueOf(saved.getId()),
                "Application moved to " + target);
        return ApiResponse.ok("Application status updated", toAppDto(saved));
    }

    @GetMapping("/interviews")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','RECRUITER')")
    @Transactional(readOnly = true)
    public ApiResponse<List<Interview>> listInterviews(@RequestParam Long applicationId) {
        return ApiResponse.ok(interviewRepo.findByApplicationIdOrderByScheduledAtAsc(applicationId));
    }

    @PostMapping("/interviews")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','RECRUITER')")
    @Transactional
    public ApiResponse<Interview> scheduleInterview(@Valid @RequestBody InterviewRequest req) {
        Application app = applicationRepo.findById(req.applicationId())
                .orElseThrow(() -> new ResourceNotFoundException("Application not found"));
        if ("REJECTED".equals(app.getStatus()) || "SELECTED".equals(app.getStatus())) {
            throw new BusinessRuleException("Cannot schedule interview for finalized application.");
        }
        Interview interview = new Interview();
        interview.setApplication(app);
        interview.setRoundName(req.roundName().trim());
        interview.setScheduledAt(req.scheduledAt());
        interview.setMode(req.mode().trim().toUpperCase());
        interview.setLocationOrLink(req.locationOrLink());
        interview.setStatus("SCHEDULED");
        if (req.interviewerEmployeeId() != null) {
            interview.setInterviewer(employeeRepo.findById(req.interviewerEmployeeId())
                    .orElseThrow(() -> new ResourceNotFoundException("Interviewer employee not found")));
        }
        if ("SUBMITTED".equals(app.getStatus()) || "UNDER_REVIEW".equals(app.getStatus()) || "SHORTLISTED".equals(app.getStatus())) {
            app.setStatus("INTERVIEW_SCHEDULED");
            applicationRepo.save(app);
        }
        return ApiResponse.ok("Interview scheduled", interviewRepo.save(interview));
    }

    @PutMapping("/interviews/{id}/feedback")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','RECRUITER')")
    @Transactional
    public ApiResponse<Interview> submitFeedback(@PathVariable Long id, @Valid @RequestBody InterviewFeedbackRequest req) {
        Interview i = interviewRepo.findById(id).orElseThrow(() -> new ResourceNotFoundException("Interview not found"));
        i.setRating(req.rating());
        i.setFeedback(req.feedback());
        i.setStatus(req.status().trim().toUpperCase());
        return ApiResponse.ok("Interview feedback saved", interviewRepo.save(i));
    }

    private JobDto toJobDto(JobOpening j) {
        return new JobDto(j.getId(), j.getJobCode(), j.getTitle(), j.getDescription(), j.getRequiredSkills(),
                j.getEducationalQualification(), j.getMinExperienceYears(), j.getMaxExperienceYears(),
                j.getVacancies(), j.getEmploymentType(), j.getDepartment().getId(), j.getDepartment().getName(),
                j.getDesignation() != null ? j.getDesignation().getId() : null,
                j.getDesignation() != null ? j.getDesignation().getTitle() : null,
                j.getStatus(), j.getApplicationDeadline());
    }

    private ApplicationDto toAppDto(Application a) {
        return new ApplicationDto(a.getId(), a.getJobOpening().getId(), a.getJobOpening().getTitle(),
                a.getCandidate().getId(), a.getCandidate().getFullName(), a.getCandidate().getEmail(),
                a.getCandidate().getPhone(), a.getCandidate().getResumeOriginalName(),
                a.getStatus(), a.getSource(), a.getNotes(), a.getAppliedAt());
    }
}

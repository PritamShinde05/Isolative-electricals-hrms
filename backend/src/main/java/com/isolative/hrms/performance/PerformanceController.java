package com.isolative.hrms.performance;

import com.isolative.hrms.audit.AuditLogService;
import com.isolative.hrms.common.exception.BusinessRuleException;
import com.isolative.hrms.common.exception.ResourceNotFoundException;
import com.isolative.hrms.common.response.ApiResponse;
import com.isolative.hrms.employee.Employee;
import com.isolative.hrms.employee.EmployeeRepository;
import com.isolative.hrms.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;

@RestController
@RequestMapping("/api/performance")
public class PerformanceController {
    private final PerformanceRepositories.CycleRepository cycleRepo;
    private final PerformanceRepositories.GoalRepository goalRepo;
    private final PerformanceRepositories.ReviewRepository reviewRepo;
    private final EmployeeRepository employeeRepo;
    private final AuditLogService auditLogService;
    private final CurrentUser currentUser;

    public PerformanceController(PerformanceRepositories.CycleRepository cycleRepo,
                                 PerformanceRepositories.GoalRepository goalRepo,
                                 PerformanceRepositories.ReviewRepository reviewRepo,
                                 EmployeeRepository employeeRepo,
                                 AuditLogService auditLogService,
                                 CurrentUser currentUser) {
        this.cycleRepo = cycleRepo;
        this.goalRepo = goalRepo;
        this.reviewRepo = reviewRepo;
        this.employeeRepo = employeeRepo;
        this.auditLogService = auditLogService;
        this.currentUser = currentUser;
    }

    public record CycleRequest(@NotBlank String name, @NotBlank String cycleType, @NotNull LocalDate startDate, @NotNull LocalDate endDate,
                               @Min(0) @Max(100) int selfWeightPercent, @Min(0) @Max(100) int managerWeightPercent) {}

    public record GoalRequest(@NotNull Long cycleId, @NotNull Long employeeId, @NotBlank String title,
                              @NotBlank String kpiMetric, @NotBlank String targetValue, @Min(1) @Max(100) int weightPercent) {}

    public record SelfAssessmentRequest(@NotNull Long cycleId, @NotNull BigDecimal selfRating, @NotBlank String selfComments) {}

    public record ManagerAssessmentRequest(@NotNull BigDecimal managerRating, @NotBlank String managerComments, String improvementPlan) {}

    public record GoalDto(Long id, Long cycleId, String cycleName, Long employeeId, String employeeName,
                          String title, String kpiMetric, String targetValue, int weightPercent, int progressPercent, String status) {}

    public record ReviewDto(Long id, Long cycleId, String cycleName, Long employeeId, String employeeCode, String employeeName,
                            BigDecimal selfRating, String selfComments, BigDecimal managerRating, String managerComments,
                            BigDecimal finalRating, String improvementPlan, String status) {}

    @GetMapping("/cycles")
    @Transactional(readOnly = true)
    public ApiResponse<List<PerformanceCycle>> listCycles() {
        return ApiResponse.ok(cycleRepo.findAllByOrderByStartDateDesc());
    }

    @PostMapping("/cycles")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER')")
    @Transactional
    public ApiResponse<PerformanceCycle> createCycle(@Valid @RequestBody CycleRequest req) {
        if (req.selfWeightPercent() + req.managerWeightPercent() != 100) {
            throw new BusinessRuleException("Self weight and Manager weight percentages must sum to 100.");
        }
        PerformanceCycle c = new PerformanceCycle();
        c.setName(req.name().trim());
        c.setCycleType(req.cycleType().trim().toUpperCase());
        c.setStartDate(req.startDate());
        c.setEndDate(req.endDate());
        c.setSelfWeightPercent(req.selfWeightPercent());
        c.setManagerWeightPercent(req.managerWeightPercent());
        return ApiResponse.ok("Performance cycle created", cycleRepo.save(c));
    }

    @GetMapping("/goals/my")
    @Transactional(readOnly = true)
    public ApiResponse<List<GoalDto>> myGoals() {
        var emp = employeeRepo.findByUserId(currentUser.get().getId()).orElse(null);
        if (emp == null) return ApiResponse.ok(List.of());
        return ApiResponse.ok(goalRepo.findByEmployeeIdOrderByCreatedAtDesc(emp.getId()).stream().map(this::toGoalDto).toList());
    }

    @GetMapping("/goals")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','DEPARTMENT_MANAGER')")
    @Transactional(readOnly = true)
    public ApiResponse<List<GoalDto>> listGoals(@RequestParam Long cycleId) {
        return ApiResponse.ok(goalRepo.findByCycleIdOrderByCreatedAtDesc(cycleId).stream().map(this::toGoalDto).toList());
    }

    @PostMapping("/goals")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','DEPARTMENT_MANAGER')")
    @Transactional
    public ApiResponse<GoalDto> createGoal(@Valid @RequestBody GoalRequest req) {
        PerformanceCycle cycle = cycleRepo.findById(req.cycleId()).orElseThrow(() -> new ResourceNotFoundException("Cycle not found"));
        Employee emp = employeeRepo.findById(req.employeeId()).orElseThrow(() -> new ResourceNotFoundException("Employee not found"));
        Goal g = new Goal();
        g.setCycle(cycle);
        g.setEmployee(emp);
        g.setTitle(req.title().trim());
        g.setKpiMetric(req.kpiMetric().trim());
        g.setTargetValue(req.targetValue().trim());
        g.setWeightPercent(req.weightPercent());
        g.setCreatedBy(currentUser.get().getUsername());
        return ApiResponse.ok("Goal assigned", toGoalDto(goalRepo.save(g)));
    }

    @PutMapping("/goals/{id}/progress")
    @Transactional
    public ApiResponse<GoalDto> updateProgress(@PathVariable Long id, @RequestParam int progressPercent) {
        Goal g = goalRepo.findById(id).orElseThrow(() -> new ResourceNotFoundException("Goal not found"));
        g.setProgressPercent(Math.max(0, Math.min(100, progressPercent)));
        if (g.getProgressPercent() == 100) g.setStatus("COMPLETED");
        return ApiResponse.ok("Goal progress updated", toGoalDto(goalRepo.save(g)));
    }

    @GetMapping("/reviews/my")
    @Transactional(readOnly = true)
    public ApiResponse<List<ReviewDto>> myReviews() {
        var emp = employeeRepo.findByUserId(currentUser.get().getId()).orElse(null);
        if (emp == null) return ApiResponse.ok(List.of());
        return ApiResponse.ok(reviewRepo.findByEmployeeIdOrderByCycleStartDateDesc(emp.getId()).stream().map(this::toReviewDto).toList());
    }

    @GetMapping("/reviews")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','DEPARTMENT_MANAGER')")
    @Transactional(readOnly = true)
    public ApiResponse<List<ReviewDto>> cycleReviews(@RequestParam Long cycleId) {
        List<PerformanceReview> reviews = reviewRepo.findByCycleIdOrderByEmployeeFullNameAsc(cycleId);
        if (currentUser.hasRole("DEPARTMENT_MANAGER") && !currentUser.hasAnyRole("SUPER_ADMIN", "HR_MANAGER")) {
            Employee mgr = employeeRepo.findByUserId(currentUser.get().getId())
                    .orElseThrow(() -> new AccessDeniedException("Manager employee link missing."));
            reviews = reviews.stream()
                    .filter(r -> r.getEmployee().getReportingManager() != null
                            && Objects.equals(r.getEmployee().getReportingManager().getId(), mgr.getId()))
                    .toList();
        }
        return ApiResponse.ok(reviews.stream().map(this::toReviewDto).toList());
    }

    @PostMapping("/reviews/self-assessment")
    @Transactional
    public ApiResponse<ReviewDto> submitSelf(@Valid @RequestBody SelfAssessmentRequest req) {
        Employee emp = employeeRepo.findByUserId(currentUser.get().getId())
                .orElseThrow(() -> new BusinessRuleException("No employee record linked to your account."));
        PerformanceCycle cycle = cycleRepo.findById(req.cycleId())
                .orElseThrow(() -> new ResourceNotFoundException("Performance cycle not found"));

        PerformanceReview rev = reviewRepo.findByCycleIdAndEmployeeId(cycle.getId(), emp.getId())
                .orElseGet(() -> {
                    PerformanceReview r = new PerformanceReview();
                    r.setCycle(cycle);
                    r.setEmployee(emp);
                    r.setReviewer(emp.getReportingManager());
                    return r;
                });
        rev.setSelfRating(req.selfRating());
        rev.setSelfComments(req.selfComments().trim());
        rev.setStatus("MANAGER_PENDING");
        rev.setSubmittedAt(Instant.now());
        return ApiResponse.ok("Self-assessment submitted", toReviewDto(reviewRepo.save(rev)));
    }

    @PutMapping("/reviews/{id}/manager-assessment")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','HR_MANAGER','DEPARTMENT_MANAGER')")
    @Transactional
    public ApiResponse<ReviewDto> submitManager(@PathVariable Long id, @Valid @RequestBody ManagerAssessmentRequest req) {
        PerformanceReview rev = reviewRepo.findById(id).orElseThrow(() -> new ResourceNotFoundException("Review not found"));
        rev.setManagerRating(req.managerRating());
        rev.setManagerComments(req.managerComments().trim());
        rev.setImprovementPlan(req.improvementPlan());

        BigDecimal self = rev.getSelfRating() != null ? rev.getSelfRating() : req.managerRating();
        BigDecimal wSelf = BigDecimal.valueOf(rev.getCycle().getSelfWeightPercent()).divide(new BigDecimal("100"), 4, RoundingMode.HALF_UP);
        BigDecimal wMgr = BigDecimal.valueOf(rev.getCycle().getManagerWeightPercent()).divide(new BigDecimal("100"), 4, RoundingMode.HALF_UP);
        rev.setFinalRating(self.multiply(wSelf).add(req.managerRating().multiply(wMgr)).setScale(2, RoundingMode.HALF_UP));
        rev.setStatus("COMPLETED");
        rev.setReviewedAt(Instant.now());

        PerformanceReview saved = reviewRepo.save(rev);
        auditLogService.record(currentUser.get().getId(), currentUser.get().getUsername(),
                "PERFORMANCE_REVIEW_COMPLETED", "PERFORMANCE_REVIEW", String.valueOf(saved.getId()),
                "Final rating " + saved.getFinalRating() + " for " + saved.getEmployee().getEmployeeCode());
        return ApiResponse.ok("Manager review completed", toReviewDto(saved));
    }

    private GoalDto toGoalDto(Goal g) {
        return new GoalDto(g.getId(), g.getCycle().getId(), g.getCycle().getName(),
                g.getEmployee().getId(), g.getEmployee().getFullName(),
                g.getTitle(), g.getKpiMetric(), g.getTargetValue(), g.getWeightPercent(), g.getProgressPercent(), g.getStatus());
    }

    private ReviewDto toReviewDto(PerformanceReview r) {
        return new ReviewDto(r.getId(), r.getCycle().getId(), r.getCycle().getName(),
                r.getEmployee().getId(), r.getEmployee().getEmployeeCode(), r.getEmployee().getFullName(),
                r.getSelfRating(), r.getSelfComments(), r.getManagerRating(), r.getManagerComments(),
                r.getFinalRating(), r.getImprovementPlan(), r.getStatus());
    }
}

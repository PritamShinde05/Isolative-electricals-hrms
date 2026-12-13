package com.isolative.hrms.onboarding;

import com.isolative.hrms.department.Department;
import com.isolative.hrms.designation.Designation;
import com.isolative.hrms.employee.Employee;
import com.isolative.hrms.recruitment.Candidate;
import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "onboarding_records")
public class OnboardingRecord {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "candidate_id")
    private Candidate candidate;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "employee_id")
    private Employee employee;

    @Column(name = "proposed_full_name", nullable = false, length = 150)
    private String proposedFullName;

    @Column(name = "proposed_email", nullable = false, length = 150)
    private String proposedEmail;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "department_id", nullable = false)
    private Department department;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "designation_id")
    private Designation designation;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reporting_manager_id")
    private Employee reportingManager;

    @Column(name = "joining_date", nullable = false)
    private LocalDate joiningDate;

    @Column(nullable = false, length = 40)
    private String status = "IN_PROGRESS";

    @Column(name = "offer_letter_doc_id")
    private Long offerLetterDocId;

    @Column(name = "appointment_letter_doc_id")
    private Long appointmentLetterDocId;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public Candidate getCandidate() { return candidate; }
    public void setCandidate(Candidate candidate) { this.candidate = candidate; }
    public Employee getEmployee() { return employee; }
    public void setEmployee(Employee employee) { this.employee = employee; }
    public String getProposedFullName() { return proposedFullName; }
    public void setProposedFullName(String proposedFullName) { this.proposedFullName = proposedFullName; }
    public String getProposedEmail() { return proposedEmail; }
    public void setProposedEmail(String proposedEmail) { this.proposedEmail = proposedEmail; }
    public Department getDepartment() { return department; }
    public void setDepartment(Department department) { this.department = department; }
    public Designation getDesignation() { return designation; }
    public void setDesignation(Designation designation) { this.designation = designation; }
    public Employee getReportingManager() { return reportingManager; }
    public void setReportingManager(Employee reportingManager) { this.reportingManager = reportingManager; }
    public LocalDate getJoiningDate() { return joiningDate; }
    public void setJoiningDate(LocalDate joiningDate) { this.joiningDate = joiningDate; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Long getOfferLetterDocId() { return offerLetterDocId; }
    public void setOfferLetterDocId(Long offerLetterDocId) { this.offerLetterDocId = offerLetterDocId; }
    public Long getAppointmentLetterDocId() { return appointmentLetterDocId; }
    public void setAppointmentLetterDocId(Long appointmentLetterDocId) { this.appointmentLetterDocId = appointmentLetterDocId; }
    public Instant getCompletedAt() { return completedAt; }
    public void setCompletedAt(Instant completedAt) { this.completedAt = completedAt; }
}

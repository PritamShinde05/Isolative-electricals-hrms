package com.isolative.hrms.employee;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;
import java.util.List;

public final class EmployeeDtos {
    private EmployeeDtos() {}

    public record EmployeeSummaryDto(
            Long id,
            String employeeCode,
            String fullName,
            String email,
            String phone,
            Long departmentId,
            String departmentName,
            Long designationId,
            String designationTitle,
            Long reportingManagerId,
            String reportingManagerName,
            LocalDate joiningDate,
            String employmentType,
            String employmentStatus,
            String workLocation,
            boolean active
    ) {}

    public record EmployeeDetailDto(
            Long id,
            String employeeCode,
            Long userId,
            String firstName,
            String lastName,
            String fullName,
            LocalDate dateOfBirth,
            String gender,
            String phone,
            String email,
            String residentialAddress,
            LocalDate joiningDate,
            Long departmentId,
            String departmentName,
            Long designationId,
            String designationTitle,
            Long reportingManagerId,
            String reportingManagerName,
            String employmentType,
            String employmentStatus,
            String workLocation,
            String employeeCategory,
            String bankName,
            String bankAccountNumber,
            String ifscCode,
            String panNumber,
            String uanNumber,
            String esicNumber,
            boolean active,
            List<ContactDto> contacts,
            List<EducationDto> education,
            List<ExperienceDto> experience,
            List<LifecycleDto> lifecycleHistory
    ) {}

    public record CreateEmployeeRequest(
            @NotBlank String firstName,
            @NotBlank String lastName,
            LocalDate dateOfBirth,
            String gender,
            String phone,
            @NotBlank @Email String email,
            String residentialAddress,
            @NotNull LocalDate joiningDate,
            Long departmentId,
            Long designationId,
            Long reportingManagerId,
            @NotBlank String employmentType,
            String workLocation,
            String employeeCategory,
            String bankName,
            String bankAccountNumber,
            String ifscCode,
            String panNumber,
            String uanNumber,
            String esicNumber,
            boolean createUserAccount,
            String username,
            String initialPassword,
            String roleCode
    ) {}

    public record UpdateEmployeeRequest(
            @NotBlank String firstName,
            @NotBlank String lastName,
            LocalDate dateOfBirth,
            String gender,
            String phone,
            String residentialAddress,
            Long departmentId,
            Long designationId,
            Long reportingManagerId,
            @NotBlank String employmentType,
            @NotBlank String employmentStatus,
            String workLocation,
            String employeeCategory,
            String bankName,
            String bankAccountNumber,
            String ifscCode,
            String panNumber,
            String uanNumber,
            String esicNumber
    ) {}

    public record SelfUpdateProfileRequest(
            String phone,
            String residentialAddress
    ) {}

    public record PromoteTransferRequest(
            Long departmentId,
            Long designationId,
            Long reportingManagerId,
            @NotNull LocalDate effectiveDate,
            @NotBlank String remarks
    ) {}

    public record ContactDto(Long id, String contactName, String relationship, String phone, String alternatePhone, String email, boolean emergency) {}
    public record ContactRequest(@NotBlank String contactName, @NotBlank String relationship, @NotBlank String phone, String alternatePhone, String email, boolean emergency) {}

    public record EducationDto(Long id, String degree, String institution, String specialization, Integer passingYear, String gradePercentage) {}
    public record EducationRequest(@NotBlank String degree, @NotBlank String institution, String specialization, Integer passingYear, String gradePercentage) {}

    public record ExperienceDto(Long id, String companyName, String jobTitle, LocalDate startDate, LocalDate endDate, String responsibilities) {}
    public record ExperienceRequest(@NotBlank String companyName, @NotBlank String jobTitle, @NotNull LocalDate startDate, LocalDate endDate, String responsibilities) {}

    public record LifecycleDto(Long id, String eventType, String previousValue, String newValue, String remarks, LocalDate effectiveDate, String recordedBy) {}

    public record CsvImportResult(int totalRows, int importedCount, List<String> errors) {}
}

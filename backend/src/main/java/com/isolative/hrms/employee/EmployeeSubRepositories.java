package com.isolative.hrms.employee;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface EmployeeSubRepositories {
    interface ContactRepository extends JpaRepository<EmployeeContact, Long> {
        List<EmployeeContact> findByEmployeeId(Long employeeId);
    }
    interface EducationRepository extends JpaRepository<EmployeeEducation, Long> {
        List<EmployeeEducation> findByEmployeeId(Long employeeId);
    }
    interface ExperienceRepository extends JpaRepository<EmployeeExperience, Long> {
        List<EmployeeExperience> findByEmployeeId(Long employeeId);
    }
    interface LifecycleRepository extends JpaRepository<EmployeeLifecycleHistory, Long> {
        List<EmployeeLifecycleHistory> findByEmployeeIdOrderByEffectiveDateDescCreatedAtDesc(Long employeeId);
    }
}

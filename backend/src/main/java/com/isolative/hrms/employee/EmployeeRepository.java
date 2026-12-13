package com.isolative.hrms.employee;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface EmployeeRepository extends JpaRepository<Employee, Long> {
    Optional<Employee> findByUserId(Long userId);
    Optional<Employee> findByEmployeeCode(String employeeCode);
    Optional<Employee> findByEmail(String email);
    boolean existsByEmployeeCode(String employeeCode);
    boolean existsByEmail(String email);
    long countByActiveTrue();
    long countByActiveFalse();
    long countByDepartmentId(Long departmentId);
    long countByDepartmentIdAndActiveTrue(Long departmentId);
    List<Employee> findByReportingManagerIdAndActiveTrue(Long managerId);
    List<Employee> findByDepartmentIdInAndActiveTrue(List<Long> departmentIds);
    List<Employee> findByActiveTrue();

    @Query("SELECT e FROM Employee e LEFT JOIN FETCH e.department LEFT JOIN FETCH e.designation LEFT JOIN FETCH e.reportingManager " +
            "WHERE (:deptId IS NULL OR e.department.id = :deptId) " +
            "AND (:status IS NULL OR e.employmentStatus = :status) " +
            "AND (:activeOnly = false OR e.active = true) " +
            "AND (:q IS NULL OR LOWER(e.fullName) LIKE LOWER(CONCAT('%', :q, '%')) " +
            "OR LOWER(e.employeeCode) LIKE LOWER(CONCAT('%', :q, '%')) " +
            "OR LOWER(e.email) LIKE LOWER(CONCAT('%', :q, '%')))")
    Page<Employee> searchEmployees(
            @Param("deptId") Long deptId,
            @Param("status") String status,
            @Param("activeOnly") boolean activeOnly,
            @Param("q") String q,
            Pageable pageable
    );

    @Query("SELECT e FROM Employee e LEFT JOIN FETCH e.department LEFT JOIN FETCH e.designation " +
            "WHERE (e.reportingManager.id = :managerId OR e.department.id IN :deptIds) " +
            "AND (:q IS NULL OR LOWER(e.fullName) LIKE LOWER(CONCAT('%', :q, '%')) " +
            "OR LOWER(e.employeeCode) LIKE LOWER(CONCAT('%', :q, '%')))")
    Page<Employee> searchTeamEmployees(
            @Param("managerId") Long managerId,
            @Param("deptIds") List<Long> deptIds,
            @Param("q") String q,
            Pageable pageable
    );
}

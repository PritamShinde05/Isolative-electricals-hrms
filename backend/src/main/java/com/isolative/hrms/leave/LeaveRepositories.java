package com.isolative.hrms.leave;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface LeaveRepositories {
    interface LeaveTypeRepository extends JpaRepository<LeaveType, Long> {
        boolean existsByCode(String code);
        List<LeaveType> findAllByOrderByNameAsc();
    }

    interface LeavePolicyRepository extends JpaRepository<LeavePolicy, Long> {
        List<LeavePolicy> findByLeaveTypeIdAndActiveTrue(Long leaveTypeId);
        List<LeavePolicy> findAllByOrderByNameAsc();
    }

    interface LeaveBalanceRepository extends JpaRepository<LeaveBalance, Long> {
        Optional<LeaveBalance> findByEmployeeIdAndLeaveTypeIdAndLeaveYear(Long empId, Long typeId, int year);
        List<LeaveBalance> findByEmployeeIdAndLeaveYear(Long empId, int year);
    }

    interface LeaveRequestRepository extends JpaRepository<LeaveRequest, Long> {
        List<LeaveRequest> findByEmployeeIdOrderByCreatedAtDesc(Long empId);

        @Query("SELECT lr FROM LeaveRequest lr WHERE lr.employee.id = :empId " +
                "AND lr.status IN ('PENDING_MANAGER','PENDING_HR','APPROVED') " +
                "AND lr.startDate <= :endDate AND lr.endDate >= :startDate")
        List<LeaveRequest> findOverlapping(@Param("empId") Long empId,
                                           @Param("startDate") LocalDate startDate,
                                           @Param("endDate") LocalDate endDate);

        @Query("SELECT lr FROM LeaveRequest lr WHERE lr.status IN ('PENDING_MANAGER','PENDING_HR') " +
                "ORDER BY lr.createdAt ASC")
        List<LeaveRequest> findAllPending();

        @Query("SELECT lr FROM LeaveRequest lr WHERE lr.status = 'PENDING_MANAGER' AND " +
                "(lr.employee.reportingManager.id = :managerId OR lr.employee.department.id IN :deptIds) " +
                "ORDER BY lr.createdAt ASC")
        List<LeaveRequest> findPendingForManager(@Param("managerId") Long managerId, @Param("deptIds") List<Long> deptIds);

        @Query("SELECT lr FROM LeaveRequest lr WHERE lr.status = 'APPROVED' " +
                "AND lr.startDate <= :endDate AND lr.endDate >= :startDate")
        List<LeaveRequest> findApprovedInRange(@Param("startDate") LocalDate startDate, @Param("endDate") LocalDate endDate);

        long countByStatusIn(List<String> statuses);
    }

    interface LeaveApprovalRepository extends JpaRepository<LeaveApproval, Long> {
        List<LeaveApproval> findByLeaveRequestIdOrderByDecidedAtAsc(Long leaveRequestId);
    }
}

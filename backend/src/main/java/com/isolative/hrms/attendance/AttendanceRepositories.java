package com.isolative.hrms.attendance;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface AttendanceRepositories {
    interface RecordRepository extends JpaRepository<AttendanceRecord, Long> {
        Optional<AttendanceRecord> findByEmployeeIdAndAttendanceDate(Long employeeId, LocalDate date);
        List<AttendanceRecord> findByEmployeeIdAndAttendanceDateBetweenOrderByAttendanceDateDesc(Long employeeId, LocalDate start, LocalDate end);
        List<AttendanceRecord> findByAttendanceDateOrderByEmployeeFullNameAsc(LocalDate date);
        long countByAttendanceDateAndStatus(LocalDate date, String status);

        @Query("SELECT r FROM AttendanceRecord r WHERE r.attendanceDate BETWEEN :start AND :end " +
                "AND (:deptId IS NULL OR r.employee.department.id = :deptId) ORDER BY r.attendanceDate DESC")
        List<AttendanceRecord> findReport(@Param("start") LocalDate start, @Param("end") LocalDate end, @Param("deptId") Long deptId);

        @Query("SELECT r FROM AttendanceRecord r WHERE r.attendanceDate = :date AND " +
                "(r.employee.reportingManager.id = :managerId OR r.employee.department.id IN :deptIds)")
        List<AttendanceRecord> findTeamForDate(@Param("managerId") Long managerId, @Param("deptIds") List<Long> deptIds, @Param("date") LocalDate date);
    }

    interface CorrectionRepository extends JpaRepository<AttendanceCorrection, Long> {
        List<AttendanceCorrection> findByEmployeeIdOrderByCreatedAtDesc(Long employeeId);
        List<AttendanceCorrection> findByStatusOrderByCreatedAtDesc(String status);
        List<AttendanceCorrection> findAllByOrderByCreatedAtDesc();
    }
}

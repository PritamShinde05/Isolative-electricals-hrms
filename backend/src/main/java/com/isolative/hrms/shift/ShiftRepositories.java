package com.isolative.hrms.shift;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface ShiftRepositories {
    interface ShiftRepository extends JpaRepository<Shift, Long> {
        boolean existsByCode(String code);
        List<Shift> findAllByOrderByStartTimeAsc();
    }

    interface EmployeeShiftRepository extends JpaRepository<EmployeeShift, Long> {
        @Query("SELECT es FROM EmployeeShift es WHERE es.employee.id = :empId AND es.active = true " +
                "AND es.effectiveFrom <= :date AND (es.effectiveTo IS NULL OR es.effectiveTo >= :date) " +
                "ORDER BY es.effectiveFrom DESC")
        List<EmployeeShift> findActiveForDate(@Param("empId") Long empId, @Param("date") LocalDate date);

        List<EmployeeShift> findByEmployeeIdOrderByEffectiveFromDesc(Long empId);
    }

    interface HolidayRepository extends JpaRepository<Holiday, Long> {
        List<Holiday> findByHolidayDateBetweenOrderByHolidayDateAsc(LocalDate start, LocalDate end);
        Optional<Holiday> findByHolidayDate(LocalDate date);
        List<Holiday> findAllByOrderByHolidayDateAsc();
    }
}

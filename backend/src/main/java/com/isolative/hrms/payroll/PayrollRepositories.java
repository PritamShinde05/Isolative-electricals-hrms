package com.isolative.hrms.payroll;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface PayrollRepositories {
    interface ComponentRepository extends JpaRepository<SalaryComponent, Long> {
        boolean existsByCode(String code);
        List<SalaryComponent> findAllByOrderByComponentTypeAscNameAsc();
    }

    interface StatutoryRuleRepository extends JpaRepository<StatutoryRule, Long> {
        @Query("SELECT sr FROM StatutoryRule sr WHERE sr.active = true AND sr.effectiveFrom <= :date " +
                "AND (sr.effectiveTo IS NULL OR sr.effectiveTo >= :date) ORDER BY sr.effectiveFrom DESC")
        List<StatutoryRule> findEffectiveRules(@Param("date") LocalDate date);
        List<StatutoryRule> findAllByOrderByEffectiveFromDesc();
    }

    interface SalaryStructureRepository extends JpaRepository<SalaryStructure, Long> {
        Optional<SalaryStructure> findFirstByEmployeeIdAndActiveTrueOrderByEffectiveFromDesc(Long employeeId);
        List<SalaryStructure> findByEmployeeIdOrderByEffectiveFromDesc(Long employeeId);
        List<SalaryStructure> findByActiveTrue();
    }

    interface RevisionRepository extends JpaRepository<SalaryRevisionHistory, Long> {
        List<SalaryRevisionHistory> findByEmployeeIdOrderByEffectiveDateDesc(Long employeeId);
    }

    interface PayrollRunRepository extends JpaRepository<PayrollRun, Long> {
        Optional<PayrollRun> findByPayrollYearAndPayrollMonth(int year, int month);
        List<PayrollRun> findAllByOrderByPayrollYearDescPayrollMonthDesc();
    }

    interface PayrollDetailRepository extends JpaRepository<PayrollDetail, Long> {
        List<PayrollDetail> findByPayrollRunIdOrderByEmployeeFullNameAsc(Long runId);
        Optional<PayrollDetail> findByPayrollRunIdAndEmployeeId(Long runId, Long empId);
    }

    interface AdjustmentRepository extends JpaRepository<PayrollAdjustment, Long> {
        List<PayrollAdjustment> findByPayrollRunId(Long runId);
    }

    interface PayslipRepository extends JpaRepository<Payslip, Long> {
        List<Payslip> findByEmployeeIdOrderByPayrollYearDescPayrollMonthDesc(Long employeeId);
        Optional<Payslip> findByPayrollDetailId(Long detailId);
    }
}

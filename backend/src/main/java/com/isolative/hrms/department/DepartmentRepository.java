package com.isolative.hrms.department;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface DepartmentRepository extends JpaRepository<Department, Long> {
    boolean existsByCode(String code);
    boolean existsByName(String name);
    Optional<Department> findByCode(String code);
    List<Department> findAllByOrderByNameAsc();
    List<Department> findByHeadEmployeeId(Long headEmployeeId);
}

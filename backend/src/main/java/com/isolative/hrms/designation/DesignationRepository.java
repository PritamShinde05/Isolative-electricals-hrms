package com.isolative.hrms.designation;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface DesignationRepository extends JpaRepository<Designation, Long> {
    boolean existsByCode(String code);
    Optional<Designation> findByCode(String code);
    List<Designation> findAllByOrderByLevelRankAscTitleAsc();
}

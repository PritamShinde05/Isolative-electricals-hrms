package com.isolative.hrms.user;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LoginHistoryRepository extends JpaRepository<LoginHistory, Long> {
    Page<LoginHistory> findByUsernameOrderByLoginAtDesc(String username, Pageable pageable);
    Page<LoginHistory> findAllByOrderByLoginAtDesc(Pageable pageable);
}

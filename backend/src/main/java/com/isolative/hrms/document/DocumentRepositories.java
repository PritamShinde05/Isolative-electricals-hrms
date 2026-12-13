package com.isolative.hrms.document;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface DocumentRepositories {
    interface CategoryRepository extends JpaRepository<DocumentCategory, Long> {
        List<DocumentCategory> findAllByOrderByNameAsc();
    }
    interface DocumentRepository extends JpaRepository<Document, Long> {
        List<Document> findByActiveTrueOrderByCreatedAtDesc();
        List<Document> findByEmployeeIdAndActiveTrueOrderByCreatedAtDesc(Long employeeId);
        List<Document> findByVisibilityScopeAndActiveTrueOrderByCreatedAtDesc(String visibilityScope);
    }
}

package com.isolative.hrms.document;

import com.isolative.hrms.employee.Employee;
import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "document_categories")
public class DocumentCategory {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, unique = true, length = 40)
    private String code;
    @Column(nullable = false, length = 100)
    private String name;
    @Column(nullable = false)
    private boolean confidential = true;
    @Column(name = "retention_days")
    private Integer retentionDays;
    @Column(nullable = false)
    private boolean active = true;

    public Long getId() { return id; }
    public String getCode() { return code; }
    public String getName() { return name; }
    public boolean isConfidential() { return confidential; }
    public Integer getRetentionDays() { return retentionDays; }
    public boolean isActive() { return active; }
}

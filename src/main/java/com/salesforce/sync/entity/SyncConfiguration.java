package com.salesforce.sync.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.Map;

@Entity
@Table(name = "sync_configurations")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SyncConfiguration {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false)
    private String salesforceObject;

    @Column(nullable = false)
    private String targetTable;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private SyncMode syncMode; // FULL, DELTA, NEAR_REAL_TIME

    @Column(nullable = false)
    private Integer batchSize;

    @Column(nullable = false, columnDefinition = "INTEGER DEFAULT 4")
    @Builder.Default
    private Integer parallelism = 4;

    @Column(nullable = false)
    private String cronExpression; // "0 0 * * * ?" for every hour

    @Column(nullable = false)
    private Boolean deleteDeletedRecords; // true = delete records removed from SF

    @Column(nullable = false)
    private Boolean truncateBeforeLoad; // true = truncate table before loading

    @Column(nullable = false)
    private String lastSyncDate; // ISO format: "T0" (all), "T1" (1 day), "T7" (7 days), etc.

    @Column(columnDefinition = "text")
    private String fieldMapping;

    @Column(columnDefinition = "text")
    private String maskingConfig;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private SyncStatus status; // ACTIVE, INACTIVE, ERROR

    @Column(nullable = false)
    private Boolean enabled;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @Column(name = "next_scheduled_at")
    private LocalDateTime nextScheduledAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public enum SyncMode {
        FULL, DELTA, NEAR_REAL_TIME
    }

    public enum SyncStatus {
        ACTIVE, INACTIVE, ERROR
    }
}

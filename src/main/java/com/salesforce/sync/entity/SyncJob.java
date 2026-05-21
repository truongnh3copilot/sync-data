package com.salesforce.sync.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "sync_jobs")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SyncJob {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "config_id", nullable = false)
    private SyncConfiguration configuration;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private JobStatus status; // PENDING, RUNNING, SUCCESS, FAILED

    @Column(name = "started_at")
    private LocalDateTime startedAt;

    @Column(name = "finished_at")
    private LocalDateTime finishedAt;

    @Column(nullable = false)
    private Long recordsCreated;

    @Column(nullable = false)
    private Long recordsUpdated;

    @Column(nullable = false)
    private Long recordsDeleted;

    @Column(nullable = false)
    private Long recordsFailed;

    @Column(columnDefinition = "TEXT")
    private String errorMessage;

    @Column(columnDefinition = "TEXT")
    private String logs;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        if (recordsCreated == null) recordsCreated = 0L;
        if (recordsUpdated == null) recordsUpdated = 0L;
        if (recordsDeleted == null) recordsDeleted = 0L;
        if (recordsFailed == null) recordsFailed = 0L;
    }

    public enum JobStatus {
        PENDING, RUNNING, SUCCESS, FAILED, PARTIAL_SUCCESS
    }
}

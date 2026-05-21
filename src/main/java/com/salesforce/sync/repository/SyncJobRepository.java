package com.salesforce.sync.repository;

import com.salesforce.sync.entity.SyncJob;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface SyncJobRepository extends JpaRepository<SyncJob, Long> {
    Page<SyncJob> findByConfigurationId(Long configId, Pageable pageable);

    List<SyncJob> findByStatus(SyncJob.JobStatus status);

    List<SyncJob> findByConfigurationIdOrderByCreatedAtDesc(Long configId);

    Page<SyncJob> findAll(Pageable pageable);

    List<SyncJob> findByCreatedAtBetween(LocalDateTime start, LocalDateTime end);
}

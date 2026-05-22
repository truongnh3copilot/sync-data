package com.salesforce.sync.service;

import com.salesforce.sync.dto.SyncJobDTO;
import com.salesforce.sync.entity.SyncConfiguration;
import com.salesforce.sync.entity.SyncJob;
import com.salesforce.sync.repository.SyncConfigurationRepository;
import com.salesforce.sync.repository.SyncJobRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.concurrent.Executor;

@Service
@RequiredArgsConstructor
@Slf4j
public class SyncJobService {

    private final SyncJobRepository syncJobRepository;
    private final SyncConfigurationRepository configRepository;
    private final SyncEngineService syncEngineService;
    private final Executor syncTaskExecutor;

    public SyncJobDTO triggerSync(Long configId) {
        SyncConfiguration config = configRepository.findById(configId)
                .orElseThrow(() -> new RuntimeException("Configuration not found: " + configId));

        SyncJob job = SyncJob.builder()
                .configuration(config)
                .status(SyncJob.JobStatus.PENDING)
                .startedAt(LocalDateTime.now())
                .recordsCreated(0L)
                .recordsUpdated(0L)
                .recordsDeleted(0L)
                .recordsFailed(0L)
                .build();

        SyncJob savedJob = syncJobRepository.save(job);
        log.info("Created sync job: {} for configuration: {}", savedJob.getId(), configId);

        // Run sync asynchronously via thread pool
        syncTaskExecutor.execute(() -> executeSyncAsync(savedJob.getId(), config));

        return SyncJobDTO.from(savedJob);
    }

    private void executeSyncAsync(Long jobId, SyncConfiguration config) {
        try {
            SyncJob job = syncJobRepository.findById(jobId).orElse(null);
            if (job == null) {
                log.warn("Job {} was deleted before execution started, skipping", jobId);
                return;
            }

            job.setStatus(SyncJob.JobStatus.RUNNING);
            syncJobRepository.save(job);

            // Execute sync based on sync mode
            SyncEngineService.SyncResult result = syncEngineService.executeSync(config);

            job.setRecordsCreated(result.getRecordsCreated());
            job.setRecordsUpdated(result.getRecordsUpdated());
            job.setRecordsDeleted(result.getRecordsDeleted());
            job.setRecordsFailed(result.getRecordsFailed());
            job.setLogs(result.getLogs());
            job.setFinishedAt(LocalDateTime.now());

            if (result.isSuccess()) {
                job.setStatus(SyncJob.JobStatus.SUCCESS);
            } else {
                job.setStatus(result.getRecordsFailed() > 0 ?
                    SyncJob.JobStatus.PARTIAL_SUCCESS : SyncJob.JobStatus.FAILED);
                job.setErrorMessage(result.getErrorMessage());
            }

            syncJobRepository.save(job);

            // Refresh next scheduled run time on the config
            configRepository.findById(job.getConfiguration().getId()).ifPresent(cfg -> {
                cfg.setNextScheduledAt(SyncConfigService.computeNextRun(cfg.getCronExpression()));
                configRepository.save(cfg);
            });

            log.info("Sync job completed: {} with status: {}", jobId, job.getStatus());

        } catch (Exception e) {
            log.error("Error executing sync job: {}", jobId, e);
            SyncJob job = syncJobRepository.findById(jobId).orElse(null);
            if (job != null) {
                job.setStatus(SyncJob.JobStatus.FAILED);
                job.setErrorMessage(e.getMessage());
                job.setFinishedAt(LocalDateTime.now());
                syncJobRepository.save(job);
            }
        }
    }

    public SyncJobDTO getJobById(Long jobId) {
        return syncJobRepository.findById(jobId)
                .map(SyncJobDTO::from)
                .orElse(null);
    }

    public Page<SyncJobDTO> getAllJobs(Pageable pageable) {
        Pageable sorted = PageRequest.of(
                pageable.getPageNumber(), pageable.getPageSize(),
                Sort.by(Sort.Direction.DESC, "startedAt"));
        return syncJobRepository.findAll(sorted).map(SyncJobDTO::from);
    }

    public Page<SyncJobDTO> getJobsByConfigId(Long configId, Pageable pageable) {
        Pageable sorted = PageRequest.of(
                pageable.getPageNumber(), pageable.getPageSize(),
                Sort.by(Sort.Direction.DESC, "startedAt"));
        return syncJobRepository.findByConfigurationId(configId, sorted).map(SyncJobDTO::from);
    }

    public SyncJobDTO getLatestJob(Long configId) {
        List<SyncJob> jobs = syncJobRepository.findByConfigurationIdOrderByCreatedAtDesc(configId);
        if (jobs.isEmpty()) {
            throw new RuntimeException("No jobs found for configuration: " + configId);
        }
        return SyncJobDTO.from(jobs.get(0));
    }
}

package com.salesforce.sync.controller;

import com.salesforce.sync.dto.SyncJobDTO;
import com.salesforce.sync.service.SyncJobService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v1/sync-jobs")
@RequiredArgsConstructor
@Slf4j
@CrossOrigin(origins = "*", maxAge = 3600)
public class SyncJobController {

    private final SyncJobService syncJobService;

    @PostMapping("/trigger/{configId}")
    public ResponseEntity<SyncJobDTO> triggerSync(@PathVariable Long configId) {
        log.info("Triggering sync for configuration: {}", configId);
        SyncJobDTO job = syncJobService.triggerSync(configId);
        return ResponseEntity.status(HttpStatus.CREATED).body(job);
    }

    @GetMapping("/{jobId}")
    public ResponseEntity<SyncJobDTO> getJobStatus(@PathVariable Long jobId) {
        SyncJobDTO job = syncJobService.getJobById(jobId);
        return job != null ? ResponseEntity.ok(job) : ResponseEntity.notFound().build();
    }

    @GetMapping
    public ResponseEntity<Page<SyncJobDTO>> getAllJobs(Pageable pageable) {
        log.info("Fetching all sync jobs");
        Page<SyncJobDTO> jobs = syncJobService.getAllJobs(pageable);
        return ResponseEntity.ok(jobs);
    }

    @GetMapping("/config/{configId}")
    public ResponseEntity<Page<SyncJobDTO>> getJobsByConfig(@PathVariable Long configId, Pageable pageable) {
        log.info("Fetching jobs for configuration: {}", configId);
        Page<SyncJobDTO> jobs = syncJobService.getJobsByConfigId(configId, pageable);
        return ResponseEntity.ok(jobs);
    }

    @GetMapping("/latest/{configId}")
    public ResponseEntity<SyncJobDTO> getLatestJob(@PathVariable Long configId) {
        log.info("Fetching latest job for configuration: {}", configId);
        SyncJobDTO job = syncJobService.getLatestJob(configId);
        return job != null ? ResponseEntity.ok(job) : ResponseEntity.notFound().build();
    }
}

package com.salesforce.sync.controller;

import com.salesforce.sync.dto.SyncConfigDTO;
import com.salesforce.sync.service.SyncConfigService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/v1/sync-configs")
@RequiredArgsConstructor
@Slf4j
@CrossOrigin(origins = "*", maxAge = 3600)
public class SyncConfigController {

    private final SyncConfigService syncConfigService;

    @PostMapping
    public ResponseEntity<SyncConfigDTO> create(@RequestBody SyncConfigDTO dto) {
        log.info("Creating sync configuration: {}", dto.getName());
        SyncConfigDTO created = syncConfigService.create(dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping("/{id}")
    public ResponseEntity<SyncConfigDTO> getById(@PathVariable Long id) {
        log.info("Fetching sync configuration: {}", id);
        SyncConfigDTO config = syncConfigService.getById(id);
        return ResponseEntity.ok(config);
    }

    @GetMapping
    public ResponseEntity<Page<SyncConfigDTO>> getAll(Pageable pageable) {
        log.info("Fetching all sync configurations");
        Page<SyncConfigDTO> configs = syncConfigService.getAll(pageable);
        return ResponseEntity.ok(configs);
    }

    @GetMapping("/active")
    public ResponseEntity<List<SyncConfigDTO>> getActiveConfigs() {
        log.info("Fetching active sync configurations");
        List<SyncConfigDTO> configs = syncConfigService.getActive();
        return ResponseEntity.ok(configs);
    }

    @PutMapping("/{id}")
    public ResponseEntity<SyncConfigDTO> update(@PathVariable Long id, @RequestBody SyncConfigDTO dto) {
        log.info("Updating sync configuration: {}", id);
        SyncConfigDTO updated = syncConfigService.update(id, dto);
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        log.info("Deleting sync configuration: {}", id);
        syncConfigService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{id}/enable")
    public ResponseEntity<SyncConfigDTO> enable(@PathVariable Long id) {
        log.info("Enabling sync configuration: {}", id);
        SyncConfigDTO updated = syncConfigService.setEnabled(id, true);
        return ResponseEntity.ok(updated);
    }

    @PutMapping("/{id}/disable")
    public ResponseEntity<SyncConfigDTO> disable(@PathVariable Long id) {
        log.info("Disabling sync configuration: {}", id);
        SyncConfigDTO updated = syncConfigService.setEnabled(id, false);
        return ResponseEntity.ok(updated);
    }
}

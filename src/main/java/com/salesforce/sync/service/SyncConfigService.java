package com.salesforce.sync.service;

import com.salesforce.sync.dto.SyncConfigDTO;
import com.salesforce.sync.entity.SyncConfiguration;
import com.salesforce.sync.repository.SyncConfigurationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.quartz.CronExpression;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Date;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class SyncConfigService {

    private final SyncConfigurationRepository repository;

    static LocalDateTime computeNextRun(String cronExpr) {
        try {
            Date next = new CronExpression(cronExpr).getNextValidTimeAfter(new Date());
            return next == null ? null : next.toInstant().atZone(ZoneId.systemDefault()).toLocalDateTime();
        } catch (Exception e) {
            return null;
        }
    }

    @Transactional
    public SyncConfigDTO create(SyncConfigDTO dto) {
        SyncConfiguration config = SyncConfiguration.builder()
                .name(dto.getName())
                .description(dto.getDescription())
                .salesforceObject(dto.getSalesforceObject())
                .targetTable(dto.getTargetTable())
                .syncMode(SyncConfiguration.SyncMode.valueOf(dto.getSyncMode()))
                .batchSize(dto.getBatchSize())
                .cronExpression(dto.getCronExpression())
                .deleteDeletedRecords(dto.getDeleteDeletedRecords())
                .truncateBeforeLoad(dto.getTruncateBeforeLoad())
                .lastSyncDate(dto.getLastSyncDate())
                .fieldMapping(dto.getFieldMapping())
                .maskingConfig(dto.getMaskingConfig())
                .status(Boolean.TRUE.equals(dto.getEnabled())
                        ? SyncConfiguration.SyncStatus.ACTIVE
                        : SyncConfiguration.SyncStatus.INACTIVE)
                .enabled(dto.getEnabled() != null ? dto.getEnabled() : true)
                .nextScheduledAt(computeNextRun(dto.getCronExpression()))
                .createdAt(LocalDateTime.now())
                .updatedAt(LocalDateTime.now())
                .build();

        SyncConfiguration saved = repository.save(config);
        log.info("Created sync configuration: {}", saved.getId());
        return SyncConfigDTO.from(saved);
    }

    public SyncConfigDTO getById(Long id) {
        SyncConfiguration config = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Configuration not found: " + id));
        return SyncConfigDTO.from(config);
    }

    public Page<SyncConfigDTO> getAll(Pageable pageable) {
        return repository.findAll(pageable)
                .map(SyncConfigDTO::from);
    }

    public List<SyncConfigDTO> getActive() {
        return repository.findAllByEnabled(true)
                .stream()
                .map(SyncConfigDTO::from)
                .collect(Collectors.toList());
    }

    @Transactional
    public SyncConfigDTO update(Long id, SyncConfigDTO dto) {
        SyncConfiguration config = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Configuration not found: " + id));

        config.setName(dto.getName());
        config.setDescription(dto.getDescription());
        config.setSalesforceObject(dto.getSalesforceObject());
        config.setTargetTable(dto.getTargetTable());
        config.setSyncMode(SyncConfiguration.SyncMode.valueOf(dto.getSyncMode()));
        config.setBatchSize(dto.getBatchSize());
        config.setCronExpression(dto.getCronExpression());
        config.setDeleteDeletedRecords(dto.getDeleteDeletedRecords());
        config.setTruncateBeforeLoad(dto.getTruncateBeforeLoad());
        config.setLastSyncDate(dto.getLastSyncDate());
        config.setFieldMapping(dto.getFieldMapping());
        config.setMaskingConfig(dto.getMaskingConfig());
        config.setNextScheduledAt(computeNextRun(dto.getCronExpression()));
        config.setUpdatedAt(LocalDateTime.now());

        SyncConfiguration updated = repository.save(config);
        log.info("Updated sync configuration: {}", id);
        return SyncConfigDTO.from(updated);
    }

    @Transactional
    public void delete(Long id) {
        if (!repository.existsById(id)) {
            throw new RuntimeException("Configuration not found: " + id);
        }
        repository.deleteById(id);
        log.info("Deleted sync configuration: {}", id);
    }

    @Transactional
    public SyncConfigDTO setEnabled(Long id, Boolean enabled) {
        SyncConfiguration config = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Configuration not found: " + id));

        config.setEnabled(enabled);
        config.setStatus(enabled ? SyncConfiguration.SyncStatus.ACTIVE : SyncConfiguration.SyncStatus.INACTIVE);
        config.setNextScheduledAt(enabled ? computeNextRun(config.getCronExpression()) : null);
        config.setUpdatedAt(LocalDateTime.now());

        SyncConfiguration updated = repository.save(config);
        log.info("Set enabled={} for configuration: {}", enabled, id);
        return SyncConfigDTO.from(updated);
    }
}

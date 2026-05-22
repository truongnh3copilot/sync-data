package com.salesforce.sync.dto;

import com.salesforce.sync.entity.SyncConfiguration;
import lombok.*;

import java.time.LocalDateTime;
import java.util.Map;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SyncConfigDTO {
    private Long id;
    private String name;
    private String description;
    private String salesforceObject;
    private String targetTable;
    private String syncMode;
    private Integer batchSize;
    private String cronExpression;
    private Boolean deleteDeletedRecords;
    private Boolean truncateBeforeLoad;
    private String lastSyncDate;
    private String fieldMapping;
    private String maskingConfig;
    private String status;
    private Boolean enabled;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private LocalDateTime nextScheduledAt;

    public static SyncConfigDTO from(SyncConfiguration config) {
        return SyncConfigDTO.builder()
                .id(config.getId())
                .name(config.getName())
                .description(config.getDescription())
                .salesforceObject(config.getSalesforceObject())
                .targetTable(config.getTargetTable())
                .syncMode(config.getSyncMode().toString())
                .batchSize(config.getBatchSize())
                .cronExpression(config.getCronExpression())
                .deleteDeletedRecords(config.getDeleteDeletedRecords())
                .truncateBeforeLoad(config.getTruncateBeforeLoad())
                .lastSyncDate(config.getLastSyncDate())
                .fieldMapping(config.getFieldMapping())
                .maskingConfig(config.getMaskingConfig())
                .status(config.getStatus().toString())
                .enabled(config.getEnabled())
                .createdAt(config.getCreatedAt())
                .updatedAt(config.getUpdatedAt())
                .nextScheduledAt(config.getNextScheduledAt())
                .build();
    }
}

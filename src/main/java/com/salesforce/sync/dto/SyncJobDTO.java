package com.salesforce.sync.dto;

import com.salesforce.sync.entity.SyncJob;
import lombok.*;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SyncJobDTO {
    private Long id;
    private Long configId;
    private String configName;
    private String targetTable;
    private String syncMode;
    private String status;
    private LocalDateTime startedAt;
    private LocalDateTime finishedAt;
    private Long recordsCreated;
    private Long recordsUpdated;
    private Long recordsDeleted;
    private Long recordsFailed;
    private String errorMessage;
    private String logs;
    private LocalDateTime createdAt;
    private Long durationSeconds;

    public static SyncJobDTO from(SyncJob job) {
        long durationSeconds = 0;
        if (job.getStartedAt() != null && job.getFinishedAt() != null) {
            durationSeconds = java.time.temporal.ChronoUnit.SECONDS
                    .between(job.getStartedAt(), job.getFinishedAt());
        }

        return SyncJobDTO.builder()
                .id(job.getId())
                .configId(job.getConfiguration().getId())
                .configName(job.getConfiguration().getName())
                .targetTable(job.getConfiguration().getTargetTable())
                .syncMode(job.getConfiguration().getSyncMode().toString())
                .status(job.getStatus().toString())
                .startedAt(job.getStartedAt())
                .finishedAt(job.getFinishedAt())
                .recordsCreated(job.getRecordsCreated())
                .recordsUpdated(job.getRecordsUpdated())
                .recordsDeleted(job.getRecordsDeleted())
                .recordsFailed(job.getRecordsFailed())
                .errorMessage(job.getErrorMessage())
                .logs(job.getLogs())
                .createdAt(job.getCreatedAt())
                .durationSeconds(durationSeconds)
                .build();
    }
}

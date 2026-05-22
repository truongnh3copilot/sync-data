package com.salesforce.sync.service;

import com.salesforce.sync.entity.SyncConfiguration;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executor;
import java.util.concurrent.atomic.AtomicLong;

@Service
@RequiredArgsConstructor
@Slf4j
public class SyncEngineService {

    private final JdbcTemplate jdbcTemplate;
    private final SalesforceService salesforceService;
    private final DataMaskingService dataMaskingService;
    private final SchemaManagerService schemaManagerService;
    private final Executor syncTaskExecutor;

    public SyncResult executeSync(SyncConfiguration config) {
        SyncResult result = new SyncResult();
        StringBuilder logBuilder = new StringBuilder();

        try {
            logBuilder.append("[").append(LocalDateTime.now()).append("] Starting sync for: ")
                    .append(config.getName()).append("\n");

            // Ensure table exists with proper schema
            logBuilder.append(executePrepareSchema(config));

            // Handle truncate if configured
            if (config.getTruncateBeforeLoad()) {
                logBuilder.append("[").append(LocalDateTime.now()).append("] Truncating table: ")
                        .append(config.getTargetTable()).append("\n");
                jdbcTemplate.execute("TRUNCATE TABLE " + config.getTargetTable());
            }

            // Execute sync based on mode
            SyncResult modeResult = switch (config.getSyncMode()) {
                case FULL -> executeFullSync(config);
                case DELTA -> executeDeltaSync(config);
                case NEAR_REAL_TIME -> executeNearRealTimeSync(config);
            };

            result.setRecordsCreated(modeResult.getRecordsCreated());
            result.setRecordsUpdated(modeResult.getRecordsUpdated());
            result.setRecordsDeleted(modeResult.getRecordsDeleted());
            result.setRecordsFailed(modeResult.getRecordsFailed());
            result.setSuccess(modeResult.isSuccess());

            logBuilder.append(modeResult.getLogs());

            logBuilder.append("[").append(LocalDateTime.now()).append("] Sync completed. ")
                    .append("Created: ").append(result.getRecordsCreated()).append(", ")
                    .append("Updated: ").append(result.getRecordsUpdated()).append(", ")
                    .append("Deleted: ").append(result.getRecordsDeleted()).append(", ")
                    .append("Failed: ").append(result.getRecordsFailed()).append("\n");

            result.setLogs(logBuilder.toString());

        } catch (Exception e) {
            log.error("Error executing sync", e);
            result.setSuccess(false);
            result.setErrorMessage(e.getMessage());
            result.setLogs(logBuilder.append("ERROR: ").append(e.getMessage()).toString());
        }

        return result;
    }

    private String executePrepareSchema(SyncConfiguration config) {
        StringBuilder log = new StringBuilder();
        try {
            log.append("[").append(LocalDateTime.now()).append("] Preparing schema for table: ")
                    .append(config.getTargetTable()).append("\n");

            // Schema manager will auto-create table and columns if needed
            schemaManagerService.ensureTableExists(config);

            log.append("[").append(LocalDateTime.now()).append("] Schema ready\n");
        } catch (Exception e) {
            log.append("[ERROR] Failed to prepare schema: ").append(e.getMessage()).append("\n");
            throw new RuntimeException("Schema preparation failed", e);
        }
        return log.toString();
    }

    private SyncResult executeFullSync(SyncConfiguration config) {
        SyncResult result = new SyncResult();
        StringBuilder log = new StringBuilder();

        try {
            log.append("[").append(LocalDateTime.now()).append("] Starting FULL SYNC\n");

            AtomicLong upserted = new AtomicLong(0);
            AtomicLong failed = new AtomicLong(0);
            List<CompletableFuture<Long>> futures = new ArrayList<>();

            salesforceService.streamAllRecords(config.getSalesforceObject(), config.getBatchSize(), page -> {
                List<Map<String, Object>> masked = new ArrayList<>(page.size());
                for (Map<String, Object> record : page) {
                    try {
                        masked.add(dataMaskingService.applyMasking(record, config.getMaskingConfig()));
                    } catch (Exception e) {
                        failed.incrementAndGet();
                    }
                }
                if (!masked.isEmpty()) {
                    futures.add(CompletableFuture.supplyAsync(
                        () -> schemaManagerService.batchUpsert(config.getTargetTable(), masked, config.getBatchSize()),
                        syncTaskExecutor));
                }
            });

            for (CompletableFuture<Long> f : futures) {
                try { upserted.addAndGet(f.join()); }
                catch (Exception e) { log.append("[WARN] Batch failed: ").append(e.getMessage()).append("\n"); }
            }

            result.setRecordsCreated(upserted.get());
            result.setRecordsFailed(failed.get());
            result.setSuccess(true);
            log.append("[").append(LocalDateTime.now()).append("] FULL SYNC completed — ")
               .append(upserted.get()).append(" records\n");

        } catch (Exception e) {
            log.append("[ERROR] FULL SYNC failed: ").append(e.getMessage()).append("\n");
            result.setSuccess(false);
            result.setErrorMessage(e.getMessage());
        }

        result.setLogs(log.toString());
        return result;
    }

    private SyncResult executeDeltaSync(SyncConfiguration config) {
        SyncResult result = new SyncResult();
        StringBuilder log = new StringBuilder();

        try {
            log.append("[").append(LocalDateTime.now()).append("] Starting DELTA SYNC\n");

            AtomicLong upserted = new AtomicLong(0);
            AtomicLong failed = new AtomicLong(0);
            List<CompletableFuture<Long>> futures = new ArrayList<>();

            String soqlQuery = buildDeltaQuery(config);
            salesforceService.streamBySOQL(soqlQuery, config.getBatchSize(), page -> {
                List<Map<String, Object>> masked = new ArrayList<>(page.size());
                for (Map<String, Object> record : page) {
                    try {
                        masked.add(dataMaskingService.applyMasking(record, config.getMaskingConfig()));
                    } catch (Exception e) {
                        failed.incrementAndGet();
                    }
                }
                if (!masked.isEmpty()) {
                    futures.add(CompletableFuture.supplyAsync(
                        () -> schemaManagerService.batchUpsert(config.getTargetTable(), masked, config.getBatchSize()),
                        syncTaskExecutor));
                }
            });

            for (CompletableFuture<Long> f : futures) {
                try { upserted.addAndGet(f.join()); }
                catch (Exception e) { log.append("[WARN] Batch failed: ").append(e.getMessage()).append("\n"); }
            }

            result.setRecordsCreated(upserted.get());
            result.setRecordsFailed(failed.get());

            if (config.getDeleteDeletedRecords()) {
                result.setRecordsDeleted(deleteRemovedRecords(config));
            }

            result.setSuccess(true);
            log.append("[").append(LocalDateTime.now()).append("] DELTA SYNC completed — ")
               .append(upserted.get()).append(" records\n");

        } catch (Exception e) {
            log.append("[ERROR] DELTA SYNC failed: ").append(e.getMessage()).append("\n");
            result.setSuccess(false);
            result.setErrorMessage(e.getMessage());
        }

        result.setLogs(log.toString());
        return result;
    }

    private SyncResult executeNearRealTimeSync(SyncConfiguration config) {
        // This would typically use Salesforce Change Data Capture or Streaming API
        SyncResult result = new SyncResult();
        result.setLogs("[" + LocalDateTime.now() + "] NEAR_REAL_TIME SYNC not yet implemented\n");
        return result;
    }

    private String buildDeltaQuery(SyncConfiguration config) {
        int days = parseDaysFromSyncDate(config.getLastSyncDate());
        String lastModifiedFilter = String.format(
            " WHERE LastModifiedDate >= LAST_N_DAYS(%d)",
            Math.max(1, days)
        );
        return "SELECT * FROM " + config.getSalesforceObject() + lastModifiedFilter;
    }

    private int parseDaysFromSyncDate(String syncDate) {
        if (syncDate.equals("T0")) return 0;
        if (syncDate.startsWith("T")) {
            try {
                return Integer.parseInt(syncDate.substring(1));
            } catch (NumberFormatException e) {
                return 1;
            }
        }
        return 1;
    }

    private Long deleteRemovedRecords(SyncConfiguration config) {
        // Implementation to delete records that no longer exist in Salesforce
        return 0L;
    }

    @Data
    public static class SyncResult {
        private Long recordsCreated = 0L;
        private Long recordsUpdated = 0L;
        private Long recordsDeleted = 0L;
        private Long recordsFailed = 0L;
        private boolean success = true;
        private String errorMessage;
        private String logs;
    }
}

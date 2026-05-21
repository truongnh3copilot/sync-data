package com.salesforce.sync.service;

import com.salesforce.sync.entity.SyncConfiguration;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.BatchPreparedStatementSetter;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class SchemaManagerService {

    private final JdbcTemplate jdbcTemplate;

    // column name cache: table -> set of known column names
    private final Map<String, Set<String>> columnCache = new ConcurrentHashMap<>();

    public void ensureTableExists(SyncConfiguration config) {
        String tableName = config.getTargetTable();
        try {
            if (!tableExists(tableName)) {
                createTable(tableName);
            }
            // Warm up cache for existing columns
            loadColumnCache(tableName);
        } catch (Exception e) {
            log.error("Error ensuring table exists: {}", tableName, e);
            throw new RuntimeException("Failed to ensure table exists", e);
        }
    }

    /**
     * Batch upsert: add missing columns once, then insert all records in multi-row batches.
     */
    public long batchUpsert(String tableName, List<Map<String, Object>> records, int recordsPerBatch) {
        if (records == null || records.isEmpty()) return 0;

        // Step 1: sanitize all records and collect every unique field name
        List<SanitizedRow> rows = new ArrayList<>(records.size());
        Set<String> allFields = new LinkedHashSet<>();
        for (Map<String, Object> record : records) {
            String sfId = record.get("Id") != null ? record.get("Id").toString() : null;
            if (sfId == null || sfId.isBlank()) continue;
            Map<String, String> cols = new LinkedHashMap<>();
            for (Map.Entry<String, Object> e : record.entrySet()) {
                if ("Id".equals(e.getKey())) continue;
                String col = sanitizeColumnName(e.getKey());
                String val = e.getValue() != null ? e.getValue().toString() : null;
                cols.put(col, val);
                allFields.add(col);
            }
            rows.add(new SanitizedRow(sfId, cols));
        }

        if (rows.isEmpty()) return 0;

        // Step 2: ensure all columns exist — single ALTER TABLE for all missing columns
        addMissingColumnsBatch(tableName, allFields);

        // Step 3: build per-row INSERT template (small SQL string, no giant multi-row VALUES)
        List<String> fieldList = new ArrayList<>(allFields);
        String colsSql = "_sf_id, " + String.join(", ", fieldList);
        String placeholders = "?" + ", ?".repeat(fieldList.size());
        String updatesSql = fieldList.stream()
                .map(c -> c + " = EXCLUDED." + c)
                .collect(Collectors.joining(", "))
                + ", _updated_at = CURRENT_TIMESTAMP";
        String sqlTemplate = "INSERT INTO " + tableName + " (" + colsSql + ") VALUES (" + placeholders + ")"
                + " ON CONFLICT (_sf_id) DO UPDATE SET " + updatesSql;

        long upserted = 0;

        // Step 4: batchUpdate in sub-batches — recordsPerBatch từ config của user
        for (int start = 0; start < rows.size(); start += recordsPerBatch) {
            final List<SanitizedRow> subBatch = rows.subList(start, Math.min(start + recordsPerBatch, rows.size()));

            jdbcTemplate.batchUpdate(sqlTemplate, new BatchPreparedStatementSetter() {
                @Override
                public void setValues(PreparedStatement ps, int i) throws SQLException {
                    SanitizedRow row = subBatch.get(i);
                    ps.setString(1, row.sfId);
                    for (int j = 0; j < fieldList.size(); j++) {
                        ps.setString(j + 2, row.cols.get(fieldList.get(j)));
                    }
                }
                @Override
                public int getBatchSize() { return subBatch.size(); }
            });
            upserted += subBatch.size();
        }

        log.info("Batch upsert complete: {} rows into {}", upserted, tableName);
        return upserted;
    }

    public boolean isNewRecord(String tableName, Map<String, Object> record) {
        String id = (String) record.get("Id");
        if (id == null) return true;
        String sql = "SELECT 1 FROM " + tableName + " WHERE _sf_id = ? LIMIT 1";
        return jdbcTemplate.queryForList(sql, id).isEmpty();
    }

    private void addMissingColumnsBatch(String tableName, Set<String> allFields) {
        Set<String> known = columnCache.computeIfAbsent(tableName, t -> new HashSet<>());
        List<String> missing = allFields.stream()
                .filter(f -> !known.contains(f))
                .collect(Collectors.toList());

        if (missing.isEmpty()) return;

        String adds = missing.stream()
                .map(c -> "ADD COLUMN IF NOT EXISTS " + c + " TEXT")
                .collect(Collectors.joining(", "));
        try {
            jdbcTemplate.execute("ALTER TABLE " + tableName + " " + adds);
            known.addAll(missing);
            log.info("Added {} new columns to {}", missing.size(), tableName);
        } catch (Exception e) {
            log.warn("Batch column add failed ({}), falling back one-by-one", e.getMessage());
            for (String col : missing) {
                addColumnIfNotExists(tableName, col, "TEXT");
            }
        }
    }

    public void addColumnIfNotExists(String tableName, String columnName, String columnType) {
        Set<String> known = columnCache.computeIfAbsent(tableName, t -> new HashSet<>());
        if (known.contains(columnName)) return;

        // Not in cache — check DB
        if (!columnExists(tableName, columnName)) {
            try {
                jdbcTemplate.execute("ALTER TABLE " + tableName + " ADD COLUMN IF NOT EXISTS "
                        + columnName + " " + columnType);
                log.info("Added column {}.{}", tableName, columnName);
            } catch (Exception e) {
                log.warn("Could not add column {}.{}: {}", tableName, columnName, e.getMessage());
            }
        }
        known.add(columnName);
    }

    private void loadColumnCache(String tableName) {
        String sql = "SELECT column_name FROM information_schema.columns "
                + "WHERE table_name = ? AND table_schema = current_schema()";
        List<String> cols = jdbcTemplate.queryForList(sql, String.class, tableName.toLowerCase());
        columnCache.put(tableName, new HashSet<>(cols));
        log.debug("Loaded {} columns into cache for {}", cols.size(), tableName);
    }

    private boolean tableExists(String tableName) {
        String sql = "SELECT EXISTS(SELECT 1 FROM information_schema.tables "
                + "WHERE table_name = ? AND table_schema = current_schema())";
        Boolean exists = jdbcTemplate.queryForObject(sql, Boolean.class, tableName.toLowerCase());
        return exists != null && exists;
    }

    private void createTable(String tableName) {
        String sql = "CREATE TABLE IF NOT EXISTS " + tableName + " ("
                + "_sf_id VARCHAR(255) PRIMARY KEY, "
                + "_created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, "
                + "_updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP"
                + ")";
        jdbcTemplate.execute(sql);
        log.info("Created table: {}", tableName);
    }

    private boolean columnExists(String tableName, String columnName) {
        String sql = "SELECT EXISTS(SELECT 1 FROM information_schema.columns "
                + "WHERE table_name = ? AND column_name = ? AND table_schema = current_schema())";
        Boolean exists = jdbcTemplate.queryForObject(sql, Boolean.class,
                tableName.toLowerCase(), columnName.toLowerCase());
        return exists != null && exists;
    }

    public String sanitizeColumnName(String name) {
        String sanitized = name.toLowerCase()
                .replaceAll("[^a-z0-9_]", "_")
                .replaceAll("_{2,}", "_")
                .replaceAll("^_+|_+$", "");
        if (sanitized.matches(
                "^(id|name|data|table|index|select|from|where|order|group|by|desc|asc|limit|offset)$")) {
            sanitized = "sf_" + sanitized;
        }
        return sanitized.isEmpty() ? "field_" + Math.abs(name.hashCode()) : sanitized;
    }

    private static class SanitizedRow {
        final String sfId;
        final Map<String, String> cols;

        SanitizedRow(String sfId, Map<String, String> cols) {
            this.sfId = sfId;
            this.cols = cols;
        }
    }
}

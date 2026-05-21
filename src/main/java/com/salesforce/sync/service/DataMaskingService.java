package com.salesforce.sync.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class DataMaskingService {

    private final ObjectMapper objectMapper;

    public Map<String, Object> applyMasking(Map<String, Object> record, String maskingConfig) {
        if (maskingConfig == null || maskingConfig.isBlank()) {
            return record;
        }

        Map<String, Object> maskedRecord = new HashMap<>(record);

        try {
            Map<String, Map<String, Object>> config = objectMapper.readValue(
                    maskingConfig,
                    Map.class
            );

            for (Map.Entry<String, Map<String, Object>> entry : config.entrySet()) {
                String fieldName = entry.getKey();
                Map<String, Object> maskingRule = entry.getValue();

                if (maskedRecord.containsKey(fieldName) && maskingRule != null) {
                    String maskType = (String) maskingRule.get("type");
                    maskedRecord.put(fieldName, applyMaskingRule(
                            maskedRecord.get(fieldName),
                            maskType,
                            maskingRule
                    ));
                }
            }
        } catch (Exception e) {
            log.warn("Error applying masking config: {}", e.getMessage());
            return record;
        }

        return maskedRecord;
    }

    private Object applyMaskingRule(Object value, String maskType, Map<String, Object> rule) {
        if (value == null) {
            return null;
        }

        return switch (maskType) {
            case "HIDE" -> "***HIDDEN***";
            case "EMAIL_HASH" -> maskEmail(value.toString());
            case "PHONE_MASK" -> maskPhone(value.toString());
            case "PARTIAL" -> maskPartial(value.toString(), rule);
            case "HASH" -> hashValue(value.toString());
            default -> value;
        };
    }

    private String maskEmail(String email) {
        if (!email.contains("@")) {
            return "***@***.***";
        }
        String[] parts = email.split("@");
        String local = parts[0];
        String domain = parts[1];

        if (local.length() <= 2) {
            return "*" + local.substring(local.length() - 1) + "@" + domain;
        }
        return local.charAt(0) + "*".repeat(local.length() - 2) + local.charAt(local.length() - 1) +
                "@" + domain;
    }

    private String maskPhone(String phone) {
        if (phone.length() < 4) {
            return "****";
        }
        return "*".repeat(phone.length() - 4) + phone.substring(phone.length() - 4);
    }

    private String maskPartial(String value, Map<String, Object> rule) {
        int startChars = (Integer) rule.getOrDefault("startChars", 2);
        int endChars = (Integer) rule.getOrDefault("endChars", 2);

        if (value.length() < startChars + endChars) {
            return "*".repeat(value.length());
        }

        return value.substring(0, startChars) +
                "*".repeat(value.length() - startChars - endChars) +
                value.substring(value.length() - endChars);
    }

    private String hashValue(String value) {
        try {
            java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(value.getBytes());
            StringBuilder sb = new StringBuilder();
            for (byte b : digest) {
                sb.append(String.format("%02x", b));
            }
            return "SHA256:" + sb.toString().substring(0, 16);
        } catch (Exception e) {
            log.warn("Error hashing value", e);
            return "***HASH_ERROR***";
        }
    }
}

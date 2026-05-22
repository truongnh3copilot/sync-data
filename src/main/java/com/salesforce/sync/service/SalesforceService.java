package com.salesforce.sync.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;

@Service
@Slf4j
public class SalesforceService {

    private final RestTemplate restTemplate;

    @Value("${salesforce.login-url}")
    private String loginUrl;

    @Value("${salesforce.client-id}")
    private String clientId;

    @Value("${salesforce.client-secret}")
    private String clientSecret;

    @Value("${salesforce.username}")
    private String username;

    @Value("${salesforce.password}")
    private String password;

    @Value("${salesforce.security-token:}")
    private String securityToken;

    @Value("${salesforce.api-version:v57.0}")
    private String apiVersion;

    public SalesforceService(RestTemplate restTemplate) {
        this.restTemplate = restTemplate;
    }

    // -------------------------------------------------------------------------
    // Public API — streaming (không load toàn bộ vào RAM)
    // -------------------------------------------------------------------------

    /**
     * Stream từng page (tối đa 2000 records) của một object, gọi pageConsumer cho mỗi page.
     * RAM tối đa = 1 page tại một thời điểm.
     */
    public void streamAllRecords(String sobjectName, int batchSize,
                                  Consumer<List<Map<String, Object>>> pageConsumer) {
        SfConnection conn = authenticate();
        List<String> fields = getQueryableFields(sobjectName, conn);
        String soql = "SELECT " + String.join(", ", fields) + " FROM " + sobjectName;
        log.info("FULL sync SOQL (first 200): {}", soql.substring(0, Math.min(soql.length(), 200)));
        executeSOQLStreaming(soql, conn, batchSize, pageConsumer);
    }

    /**
     * Stream từng page cho một SOQL tuỳ ý (hỗ trợ SELECT *).
     */
    public void streamBySOQL(String soql, int batchSize,
                              Consumer<List<Map<String, Object>>> pageConsumer) {
        SfConnection conn = authenticate();
        String finalSoql = soql;
        if (soql.toUpperCase().contains("SELECT *")) {
            String objectName = extractObjectName(soql);
            List<String> fields = getQueryableFields(objectName, conn);
            finalSoql = soql.replaceFirst("(?i)SELECT \\*", "SELECT " + String.join(", ", fields));
        }
        log.info("DELTA sync SOQL (first 200): {}", finalSoql.substring(0, Math.min(finalSoql.length(), 200)));
        executeSOQLStreaming(finalSoql, conn, batchSize, pageConsumer);
    }

    // -------------------------------------------------------------------------
    // Internal
    // -------------------------------------------------------------------------

    private SfConnection authenticate() {
        String tokenUrl = loginUrl.stripTrailing() + "/services/oauth2/token";

        MultiValueMap<String, String> params = new LinkedMultiValueMap<>();
        params.add("grant_type", "password");
        params.add("client_id", clientId);
        params.add("client_secret", clientSecret);
        params.add("username", username);
        params.add("password", password + (securityToken != null ? securityToken : ""));

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

        try {
            log.info("Authenticating to Salesforce: {}", tokenUrl);
            ResponseEntity<Map> response = restTemplate.postForEntity(
                    tokenUrl, new HttpEntity<>(params, headers), Map.class);

            Map<?, ?> body = response.getBody();
            SfConnection conn = new SfConnection();
            conn.accessToken = (String) body.get("access_token");
            conn.instanceUrl = (String) body.get("instance_url");
            conn.apiVersion = apiVersion;
            log.info("Authenticated OK — instance: {}", conn.instanceUrl);
            return conn;

        } catch (HttpClientErrorException e) {
            String raw = e.getResponseBodyAsString();
            log.error("Salesforce auth failed: {}", raw);
            throw new RuntimeException("Salesforce auth failed: " + raw);
        }
    }

    @SuppressWarnings("unchecked")
    private void executeSOQLStreaming(String soql, SfConnection conn, int batchSize,
                                      Consumer<List<Map<String, Object>>> pageConsumer) {
        HttpHeaders headers = bearerHeaders(conn);
        headers.set("Sforce-Query-Options", "batchSize=2000");
        HttpEntity<Void> req = new HttpEntity<>(headers);

        URI nextUri = UriComponentsBuilder
                .fromHttpUrl(conn.instanceUrl + "/services/data/" + conn.apiVersion + "/query")
                .queryParam("q", soql)
                .encode()
                .build()
                .toUri();

        List<Map<String, Object>> buffer = new ArrayList<>();
        int totalRecords = 0;
        Integer sfTotalSize = null;
        int batchNum = 0;

        while (nextUri != null) {
            ResponseEntity<Map> response = restTemplate.exchange(nextUri, HttpMethod.GET, req, Map.class);
            Map<?, ?> body = response.getBody();

            if (sfTotalSize == null && body.get("totalSize") instanceof Number n) {
                sfTotalSize = n.intValue();
                log.info("Salesforce total records: {}, DB batch size: {}", sfTotalSize, batchSize);
            }

            List<Map<String, Object>> page = (List<Map<String, Object>>) body.get("records");
            if (page != null && !page.isEmpty()) {
                for (Map<String, Object> record : page) {
                    record.remove("attributes");
                    buffer.add(record);
                }
                totalRecords += page.size();

                while (buffer.size() >= batchSize) {
                    List<Map<String, Object>> chunk = new ArrayList<>(buffer.subList(0, batchSize));
                    buffer = new ArrayList<>(buffer.subList(batchSize, buffer.size()));
                    batchNum++;
                    int total = sfTotalSize != null ? (int) Math.ceil((double) sfTotalSize / batchSize) : -1;
                    log.info("Batch {}/{}: {} records (cumulative: {})", batchNum, total == -1 ? "?" : total, chunk.size(), totalRecords - buffer.size());
                    pageConsumer.accept(chunk);
                }
            }

            Boolean done = (Boolean) body.get("done");
            if (Boolean.TRUE.equals(done)) {
                nextUri = null;
            } else {
                String next = (String) body.get("nextRecordsUrl");
                nextUri = next != null ? URI.create(conn.instanceUrl + next) : null;
            }
        }

        if (!buffer.isEmpty()) {
            batchNum++;
            int total = sfTotalSize != null ? (int) Math.ceil((double) sfTotalSize / batchSize) : -1;
            log.info("Batch {}/{}: {} records (cumulative: {})", batchNum, total == -1 ? "?" : total, buffer.size(), totalRecords);
            pageConsumer.accept(buffer);
        }

        log.info("Streaming complete — {} batches, {} total records", batchNum, totalRecords);
    }

    @SuppressWarnings("unchecked")
    private List<String> getQueryableFields(String sobjectName, SfConnection conn) {
        String url = conn.instanceUrl + "/services/data/" + conn.apiVersion
                + "/sobjects/" + sobjectName + "/describe/";
        log.info("Describing object: {}", url);

        ResponseEntity<Map> response = restTemplate.exchange(
                url, HttpMethod.GET, new HttpEntity<>(bearerHeaders(conn)), Map.class);

        Map<?, ?> body = response.getBody();
        if (body == null) throw new RuntimeException("Empty describe response for " + sobjectName);

        Object fieldsObj = body.get("fields");
        if (fieldsObj == null) throw new RuntimeException("No fields in describe response for " + sobjectName);

        List<Map<?, ?>> fields = (List<Map<?, ?>>) fieldsObj;
        List<String> names = new ArrayList<>();
        for (Map<?, ?> f : fields) {
            String name = (String) f.get("name");
            if (name == null || name.isBlank()) continue;
            Object type = f.get("type");
            if ("address".equals(type) || "location".equals(type)) continue;
            Object queryable = f.get("queryable");
            if (queryable != null) {
                boolean isQueryable = Boolean.TRUE.equals(queryable)
                        || "true".equals(String.valueOf(queryable));
                if (!isQueryable) continue;
            }
            names.add(name);
        }
        log.info("Object {} — {} selectable fields / {} total", sobjectName, names.size(), fields.size());
        if (names.isEmpty()) throw new RuntimeException("No selectable fields found for " + sobjectName);
        return names;
    }

    private HttpHeaders bearerHeaders(SfConnection conn) {
        HttpHeaders h = new HttpHeaders();
        h.set("Authorization", "Bearer " + conn.accessToken);
        return h;
    }

    private String extractObjectName(String soql) {
        int fromIdx = soql.toUpperCase().indexOf(" FROM ");
        if (fromIdx < 0) throw new RuntimeException("Invalid SOQL: missing FROM");
        return soql.substring(fromIdx + 6).trim().split("\\s+")[0];
    }

    private static class SfConnection {
        String accessToken;
        String instanceUrl;
        String apiVersion;
    }
}

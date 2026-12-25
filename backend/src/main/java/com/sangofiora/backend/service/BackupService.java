package com.sangofiora.backend.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sangofiora.backend.config.AppProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.zip.GZIPOutputStream;

/**
 * Writes the shop's data as one SQL file. Once a day a copy goes to a private folder in Supabase Storage,
 * because the free plan has no backups of its own. The owner can also download one at any time.
 */
@Service
@Slf4j
public class BackupService {

    /**
     * Parents before children, so the file can be run from top to bottom.
     * email_messages is left out: it only holds emails on their way, with copies of what is already in the orders.
     */
    static final List<String> TABLES = List.of("shop_settings", "site_pages", "coupons", "products", "product_images", "orders",
            "order_items", "reviews", "enquiries", "payment_events", "activity_log");
    private static final String BUCKET = "backups";
    private static final int KEEP = 30;
    private static final ZoneId INDIA = ZoneId.of("Asia/Kolkata");

    /** last: the day of the newest copy. problem: what the owner should know, or null. */
    public record Status(boolean daily, LocalDate last, int copies, String problem) {}

    private final JdbcTemplate db;
    private final TransactionTemplate snapshot;
    private final AppProperties.Storage storage;
    private final ObjectMapper json = new ObjectMapper();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    private volatile boolean failed;

    public BackupService(JdbcTemplate db, PlatformTransactionManager transactions, AppProperties properties) {
        this.db = db;
        this.storage = properties.getStorage();
        // Every table is read as it was at one moment, even while orders come in
        this.snapshot = new TransactionTemplate(transactions);
        this.snapshot.setIsolationLevel(TransactionDefinition.ISOLATION_REPEATABLE_READ);
        this.snapshot.setReadOnly(true);
    }

    /** Looks every hour, so a restart or a short failure does not cost a day. */
    @Scheduled(fixedDelay = 3_600_000, initialDelay = 120_000)
    public void daily() {
        if (!configured()) return;
        try {
            String today = "sango-" + LocalDate.now(INDIA) + ".sql.gz";
            openFolder();
            List<String> copies = copies();
            if (!copies.contains(today)) {
                call("POST", "/object/" + BUCKET + "/" + today, "application/gzip", zip(create()));
                copies.add(0, today);
                log.info("Backup {} saved", today);
            }
            if (copies.size() > KEEP) {
                call("DELETE", "/object/" + BUCKET, "application/json",
                        json.writeValueAsBytes(Map.of("prefixes", copies.subList(KEEP, copies.size()))));
            }
            failed = false;
        } catch (Exception e) {
            if (e instanceof InterruptedException) Thread.currentThread().interrupt();
            failed = true;
            log.error("The daily backup failed: {}", e.getMessage());
        }
    }

    public Status status() {
        if (!configured()) return new Status(false, null, 0, null);
        try {
            List<String> copies = copies();
            LocalDate last = copies.isEmpty() ? null : LocalDate.parse(copies.getFirst().substring(6, 16));
            boolean old = last != null && last.isBefore(LocalDate.now(INDIA).minusDays(2));
            return new Status(true, last, copies.size(), failed || old ? "The daily backup is not working. Download a copy and check the server log." : null);
        } catch (Exception e) {
            if (e instanceof InterruptedException) Thread.currentThread().interrupt();
            return new Status(true, null, 0, "The backup folder could not be reached.");
        }
    }

    public String create() {
        return snapshot.execute(tx -> {
            StringBuilder sql = new StringBuilder("""
                    -- Sango Fiora, copy of %s. Contains customer names, phone numbers and addresses: keep it private.
                    -- Run this file to bring back rows that are missing. Rows that still exist are not changed.
                    -- To go back to this copy completely, first remove the two dashes in front of "truncate".
                    begin;
                    """.formatted(LocalDate.now(INDIA)));
            boolean postgres = Boolean.TRUE.equals(db.execute((java.sql.Connection c) -> c.getMetaData().getDatabaseProductName().equals("PostgreSQL")));
            if (postgres) TABLES.forEach(t -> sql.append(structure(t)));
            sql.append("-- truncate ").append(TABLES.stream().map(t -> "public." + t).collect(Collectors.joining(", "))).append(";\n");
            TABLES.forEach(t -> rows(t, sql));
            return sql.append("commit;\n").toString();
        });
    }

    /** The table itself, for a new and empty project. Row level security keeps it closed to visitors. */
    private String structure(String table) {
        List<String> parts = db.queryForList("""
                select quote_ident(a.attname) || ' ' || format_type(a.atttypid, a.atttypmod)
                  || case when a.attgenerated <> '' then ' generated always as (' || pg_get_expr(d.adbin, d.adrelid) || ') stored'
                          when d.adbin is not null then ' default ' || pg_get_expr(d.adbin, d.adrelid) else '' end
                  || case when a.attnotnull then ' not null' else '' end
                from pg_attribute a left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
                where a.attrelid = to_regclass('public.' || ?) and a.attnum > 0 and not a.attisdropped order by a.attnum""", String.class, table);
        parts.addAll(db.queryForList("""
                select 'constraint ' || quote_ident(conname) || ' ' || pg_get_constraintdef(oid) from pg_constraint
                where conrelid = to_regclass('public.' || ?) and contype in ('p', 'u', 'c') order by contype desc, conname""", String.class, table));
        return "create table if not exists public." + table + " (\n  " + String.join(",\n  ", parts) + "\n);\n"
                + "alter table public." + table + " enable row level security;\n";
    }

    private void rows(String table, StringBuilder sql) {
        List<String> columns = db.queryForList("""
                select column_name from information_schema.columns
                where lower(table_schema) = 'public' and lower(table_name) = ? and is_generated = 'NEVER' order by ordinal_position""", String.class, table);
        if (columns.isEmpty()) throw new IllegalStateException("The table " + table + " is missing");
        String names = columns.stream().map(c -> '"' + c + '"').collect(Collectors.joining(", "));
        String into = "insert into public." + table + " (" + names.toLowerCase() + ") select ";
        // Older tables may have no primary key, so "on conflict" alone could add a row twice
        int id = columns.stream().map(String::toLowerCase).toList().indexOf("id");
        db.query("select " + names + " from " + table, row -> {
            List<String> values = new ArrayList<>();
            // The database turns quoted text back into numbers, dates and the rest
            for (int i = 1; i <= columns.size(); i++) {
                String v = row.getString(i);
                values.add(v == null ? "null" : "'" + v.replace("'", "''") + "'");
            }
            sql.append(into).append(String.join(", ", values));
            if (id >= 0) sql.append(" where not exists (select 1 from public.").append(table).append(" where id = ").append(values.get(id)).append(")");
            sql.append(" on conflict do nothing;\n");
        });
    }

    private boolean configured() {
        return !storage.getUrl().isBlank() && !storage.getServiceKey().isBlank();
    }

    /** Makes the folder the first time, and never writes customer data to one that anyone can open. */
    private void openFolder() throws IOException, InterruptedException {
        HttpResponse<String> found = send("GET", "/bucket/" + BUCKET, null, null);
        if (found.statusCode() / 100 != 2) {
            call("POST", "/bucket", "application/json", json.writeValueAsBytes(Map.of("id", BUCKET, "name", BUCKET, "public", false)));
        } else if (json.readTree(found.body()).path("public").asBoolean(true)) {
            throw new IllegalStateException("The storage bucket \"" + BUCKET + "\" is public. Make it private in Supabase.");
        }
    }

    /** Newest first. */
    private List<String> copies() throws IOException, InterruptedException {
        String found = call("POST", "/object/list/" + BUCKET, "application/json",
                json.writeValueAsBytes(Map.of("prefix", "", "limit", 1000, "sortBy", Map.of("column", "name", "order", "desc"))));
        List<String> names = new ArrayList<>();
        for (JsonNode file : json.readTree(found)) {
            String name = file.path("name").asText();
            if (name.matches("sango-\\d{4}-\\d{2}-\\d{2}\\.sql\\.gz")) names.add(name);
        }
        return names;
    }

    private String call(String method, String path, String type, byte[] body) throws IOException, InterruptedException {
        HttpResponse<String> answer = send(method, path, type, body);
        if (answer.statusCode() / 100 != 2) throw new IOException("Storage answered " + answer.statusCode() + ": " + answer.body());
        return answer.body();
    }

    private HttpResponse<String> send(String method, String path, String type, byte[] body) throws IOException, InterruptedException {
        HttpRequest.Builder request = HttpRequest.newBuilder(URI.create(storage.getUrl().replaceAll("/+$", "") + "/storage/v1" + path))
                .timeout(Duration.ofSeconds(60))
                .header("Authorization", "Bearer " + storage.getServiceKey())
                .header("apikey", storage.getServiceKey())
                .method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofByteArray(body));
        if (type != null) request.header("Content-Type", type);
        return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    private static byte[] zip(String text) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (GZIPOutputStream gz = new GZIPOutputStream(out)) {
            gz.write(text.getBytes(StandardCharsets.UTF_8));
        }
        return out.toByteArray();
    }
}
